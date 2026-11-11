// Tests the forgotten-password email against a local stand-in for Brevo (NOT the real service; no real email is sent).
// Needs the backend running with:  BREVO_API_KEY=test-brevo-key  SENDER_EMAIL=sender@example.test  SENDER_NAME=NewLitera
//                                  BREVO_API_URL=http://localhost:5995/v3  APP_URL=http://localhost:4174
// Run: node docs/tools/mail_test.mjs [apiBase]   (default http://localhost:5001/api). Needs Node 22.
import { createServer } from 'node:http';
import { spawnSync } from 'node:child_process';

const API = process.argv[2] ?? 'http://localhost:5001/api';
const mails = [];
let mode = 'ok'; // 'ok' answers 201, 'fail' answers 400 like an unverified sender
const fake = createServer((req, res) => {
  const chunks = []; req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    if (req.url === '/v3/smtp/email' && req.method === 'POST') {
      mails.push({ key: req.headers['api-key'], body: JSON.parse(Buffer.concat(chunks).toString()) });
      if (mode === 'fail') { res.writeHead(400, { 'Content-Type': 'application/json' }); return res.end('{"code":"invalid_parameter","message":"Sender not valid"}'); }
      res.writeHead(201, { 'Content-Type': 'application/json' }); return res.end('{"messageId":"<test@brevo>"}');
    }
    res.writeHead(404); res.end();
  });
}).listen(5995);

let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : fail++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}`); };
const call = async (method, path, body) => {
  const res = await fetch(API + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, data: await res.json().catch(() => ({})) };
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const email = `uji-lupa-${Date.now()}@example.test`;
const OLD = 'sandi-lama-123', NEW = 'sandi-baru-456';
let x = await call('POST', '/auth/register', { name: 'Uji Lupa', email, password: OLD, role: 'reader' });
ok('register', x.status === 201);

// An account: one email goes out, in the form Brevo expects.
x = await call('POST', '/auth/forgot', { email });
ok('forgot answers 200', x.status === 200);
await wait(500);
ok('one email sent', mails.length === 1);
const m = mails[0];
ok('api-key header is sent', m?.key === 'test-brevo-key');
ok('sender and recipient', m?.body.sender.email === 'sender@example.test' && m?.body.sender.name === 'NewLitera' && m?.body.to[0].email === email);
ok('subject, text and html', m?.body.subject.includes('NewLitera') && m?.body.textContent.includes('/atur-ulang-sandi?token=') && m?.body.htmlContent.includes('<a href="http://localhost:4174/atur-ulang-sandi?token='));
const token = /token=([0-9a-f]{64})/.exec(m?.body.textContent ?? '')?.[1];
ok('token in the link', !!token);

// The link works once.
x = await call('POST', '/auth/reset', { token, password: NEW });
ok('reset with the emailed token', x.status === 200);
ok('old password no longer works', (await call('POST', '/auth/login', { email, password: OLD, role: 'reader' })).status === 401);
ok('new password works', (await call('POST', '/auth/login', { email, password: NEW, role: 'reader' })).status === 200);
ok('token cannot be used twice', (await call('POST', '/auth/reset', { token, password: 'nog-lagi-789' })).status === 400);

// No account: same answer, no email.
const before = mails.length;
x = await call('POST', '/auth/forgot', { email: `tidak-ada-${Date.now()}@example.test` });
await wait(400);
ok('unknown email: same answer, nothing sent', x.status === 200 && mails.length === before);

// Brevo refuses: the page still answers 200, and the server stays up.
mode = 'fail';
x = await call('POST', '/auth/forgot', { email });
await wait(500);
ok('Brevo refuses: answer is still 200', x.status === 200 && mails.length === before + 1);
ok('server still answers', (await call('GET', '/auth/me')).status === 200);

fake.close();
// Clean up the test account (a small temporary script inside backend/, so it can import the models).
import { writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const dir = fileURLToPath(new URL('../../backend/', import.meta.url));
writeFileSync(dir + '_clean_mail.ts', `import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDb } from './db';
import { User } from './models/User';
import { Session } from './models/Session';
import { PasswordReset } from './models/PasswordReset';
(async () => {
  await connectDb();
  const u = await User.findOne({ email: ${JSON.stringify(email)} });
  if (u) { await Session.deleteMany({ user: u._id }); await PasswordReset.deleteMany({ user: u._id }); await u.deleteOne(); }
  await mongoose.disconnect();
})();
`);
const clean = spawnSync('npx', ['tsx', '_clean_mail.ts'], { cwd: dir, encoding: 'utf8' });
rmSync(dir + '_clean_mail.ts', { force: true });
console.log(`\n${pass} ok, ${fail} failed${clean.status === 0 ? '' : ' (test account cleanup failed: delete ' + email + ' by hand)'}`);
process.exit(fail ? 1 : 0);
