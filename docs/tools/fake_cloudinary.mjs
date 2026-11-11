// A local stand-in for Cloudinary, only to try the cover pictures in a browser (docs/tools/engage_test.mjs has its own copy for
// the API test). It is NOT the real service. It checks the signature of uploads and deletes, keeps the pictures in memory,
// and serves them back at /img/<public_id>. Run: node docs/tools/fake_cloudinary.mjs   (port 5996)
// Use with, in backend/test.env:  CLOUDINARY_URL=cloudinary://test-key:test-secret@test-cloud
//                                 CLOUDINARY_API_URL=http://localhost:5996/v1_1/test-cloud
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';

const assets = new Map(); // public_id -> { bytes, type }
let delayMs = 0; // set with GET /__delay/<ms>: every picture then takes that long to arrive (to see the loading placeholders)
createServer((req, res) => {
  const chunks = []; req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (req.method === 'GET' && req.url.startsWith('/img/')) {
      const found = assets.get(decodeURIComponent(req.url.slice(5)));
      if (!found) { res.writeHead(404); return res.end(); }
      return setTimeout(() => { res.writeHead(200, { 'Content-Type': found.type, 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }); res.end(found.bytes); }, delayMs);
    }
    if (req.url === '/__count') return send(200, { assets: assets.size, ids: [...assets.keys()] });
    if (req.url.startsWith('/__delay/')) { delayMs = Number(req.url.slice(9)) || 0; return send(200, { delayMs }); }
    const body = Buffer.concat(chunks);
    const boundary = /boundary=(.+)$/.exec(req.headers['content-type'] ?? '')?.[1];
    if (!boundary) return send(400, { error: { message: 'not multipart' } });
    const fields = {}; let file = null; let fileType = 'image/png';
    for (const part of body.toString('latin1').split(`--${boundary}`).slice(1, -1)) {
      const [head, ...rest] = part.split('\r\n\r\n'); const content = rest.join('\r\n\r\n').replace(/\r\n$/, '');
      const name = /name="([^"]+)"/.exec(head)?.[1]; if (!name) continue;
      if (/filename=/.test(head)) { file = Buffer.from(content, 'latin1'); fileType = /Content-Type: ([^\r\n]+)/i.exec(head)?.[1] ?? fileType; } else fields[name] = content;
    }
    const signed = Object.keys(fields).filter((k) => !['api_key', 'signature', 'file', 'cloud_name', 'resource_type'].includes(k)).sort().map((k) => `${k}=${fields[k]}`).join('&');
    if (fields.api_key !== 'test-key' || fields.signature !== createHash('sha1').update(signed + 'test-secret').digest('hex')) return send(401, { error: { message: 'Invalid Signature' } });
    if (req.url.endsWith('/image/upload')) { assets.set(fields.public_id, { bytes: file, type: fileType }); return send(200, { public_id: fields.public_id, secure_url: `http://localhost:5996/img/${fields.public_id}`, width: 600, height: 900, bytes: file.length }); }
    if (req.url.endsWith('/image/destroy')) return send(200, { result: assets.delete(fields.public_id) ? 'ok' : 'not found' });
    send(404, {});
  });
}).listen(5996, () => console.log('fake cloudinary on 5996'));
