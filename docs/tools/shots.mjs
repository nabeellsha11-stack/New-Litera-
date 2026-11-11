// Takes screenshots of a page at scripted moments, using Chrome over the DevTools protocol.
// No dependencies. Needs Node 22 (built-in WebSocket) and Chrome or Chromium.
//
// Usage:
//   node docs/tools/shots.mjs <url> <outDir> <width> <height> '<json steps>' [reduce]
//
// A step is { "name": "...", "js": "...", "wait": 500 }:
//   js    runs in the page first (for example to scroll, click, or read numbers back)
//   wait  milliseconds to wait before the screenshot
// Pass `reduce` as the last argument to emulate prefers-reduced-motion: reduce.
//
// Example (the pen after the About section comes into view):
//   node docs/tools/shots.mjs http://localhost:4173/ /tmp/shots 1440 900 \
//     '[{"name":"about","js":"document.getElementById(\"tentang\").scrollIntoView()","wait":9000}]'
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'

const [url, outDir, w, h, stepsJson, reduce] = process.argv.slice(2)
const steps = JSON.parse(stepsJson)
mkdirSync(outDir, { recursive: true })

const bin = ['google-chrome-stable', 'google-chrome', 'chromium', 'chromium-browser', 'chrome']
  .map((name) => {
    try {
      return execFileSync('which', [name]).toString().trim()
    } catch {
      return ''
    }
  })
  .find(Boolean)
if (!bin) throw new Error('No Chrome or Chromium found')

const port = 9400 + Math.floor(Math.random() * 400)
const chrome = spawn(
  bin,
  [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--window-size=${w},${h}`,
    '--hide-scrollbars',
    '--no-first-run',
    '--no-sandbox',
    `--user-data-dir=/tmp/shots-profile-${port}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
)

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

let target
for (let i = 0; i < 50 && !target; i++) {
  await sleep(200)
  try {
    const res = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })
    target = await res.json()
  } catch {
    // Chrome is still starting.
  }
}

const ws = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((resolve) => (ws.onopen = resolve))
let nextId = 0
const waiting = new Map()
ws.onmessage = (event) => {
  const message = JSON.parse(event.data)
  if (message.id && waiting.has(message.id)) {
    waiting.get(message.id)(message)
    waiting.delete(message.id)
  }
}
const send = (method, params = {}) =>
  new Promise((resolve) => {
    const id = ++nextId
    waiting.set(id, resolve)
    ws.send(JSON.stringify({ id, method, params }))
  })

await send('Page.enable')
await send('Emulation.setDeviceMetricsOverride', { width: +w, height: +h, deviceScaleFactor: 1, mobile: +w < 600 })
if (reduce === 'reduce') {
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
}
await send('Page.navigate', { url })
await sleep(1200)

for (const step of steps) {
  if (step.js) {
    const res = await send('Runtime.evaluate', { expression: step.js, awaitPromise: true, returnByValue: true })
    const value = res.result?.result?.value
    if (value !== undefined) console.log(step.name, '→', JSON.stringify(value))
  }
  await sleep(step.wait ?? 500)
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 })
  writeFileSync(`${outDir}/${step.name}.jpg`, Buffer.from(shot.result.data, 'base64'))
}

ws.close()
chrome.kill()
console.log('done')
