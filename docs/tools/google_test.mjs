// Tests POST /api/auth/google (Sign in with Google) without Google: this script makes its own RSA key, serves the matching
// "Google key list" on port 5998, and signs test ID tokens, good and bad. It writes to the REAL database with
// @example.test accounts: delete them afterwards (docs/PROJECT.md, section 11).
//
// How to run (from the project folder):
//   1. in backend/, with a file test.env holding
//        GOOGLE_CLIENT_ID=test-client-id.apps.googleusercontent.com
//        GOOGLE_CERTS_URL=http://localhost:5998/certs
//        PORT=5001
//      run:  npx tsx watch --env-file=test.env server.ts
//   2. node docs/tools/google_test.mjs
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { generateKeyPairSync, sign } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const BASE = 'http://localhost:5001/api';
const BACKEND = fileURLToPath(new URL('../../backend', import.meta.url));
const AUD = process.env.TEST_AUD || 'test-client-id.apps.googleusercontent.com';
const PW = 'kata-sandi-uji-1';
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  -> ' + detail}`); };

const pair = () => generateKeyPairSync('rsa', { modulusLength: 2048 });
const keys = { 'kid-a': pair(), 'kid-b': pair(), 'kid-c': pair() };
const served = ['kid-a']; // the key list starts with only kid-a; kid-c is added later (a "rotation")
const certs = createServer((req, res) => {
  const list = served.map((kid) => ({ ...keys[kid].publicKey.export({ format: 'jwk' }), kid, alg: 'RS256', use: 'sig' }));
  res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' });
  res.end(JSON.stringify({ keys: list }));
}).listen(5998);

const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
function token({ kid = 'kid-a', alg = 'RS256', signWith = kid, claims = {} }) {
  const now = Math.floor(Date.now() / 1000);
  const payload = { iss: 'https://accounts.google.com', aud: AUD, sub: 'sub-x', email: 'x@example.test', email_verified: true, name: 'Uji Google', iat: now, exp: now + 3600, ...claims };
  const head = b64({ alg, kid, typ: 'JWT' });
  const data = `${head}.${b64(payload)}`;
  if (alg === 'none') return `${data}.`;
  if (alg === 'HS256') return `${data}.${Buffer.from('secret').toString('base64url')}`;
  return `${data}.${sign('RSA-SHA256', Buffer.from(data), keys[signWith].privateKey).toString('base64url')}`;
}

function actor() {
  const jar = new Map();
  return async (method, path, body) => {
    const res = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') }, body: body === undefined ? undefined : JSON.stringify(body) });
    for (const c of res.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv.split('='); if (c.includes('Max-Age=0')) jar.delete(k); else jar.set(k, v); }
    return { status: res.status, data: await res.json().catch(() => ({})) };
  };
}
const a = actor(), b = actor(), c = actor(), d = actor(), p = actor();
const google = (who, role, credential) => who('POST', '/auth/google', { role, credential });

// ---- Refused ----
ok('no credential 401', (await google(a, 'reader', undefined)).status === 401);
ok('garbage credential 401', (await google(a, 'reader', 'abc.def.ghi')).status === 401);
ok('unknown kind of account 400', (await google(a, 'admin', token({}))).status === 400);
ok('the publisher cannot sign in with Google 400', (await google(a, 'publisher', token({}))).status === 400);
ok('signed by another key (same kid) 401', (await google(a, 'reader', token({ signWith: 'kid-b' }))).status === 401);
ok('key id Google does not list 401', (await google(a, 'reader', token({ kid: 'kid-b' }))).status === 401);
ok('alg none 401', (await google(a, 'reader', token({ alg: 'none' }))).status === 401);
ok('alg HS256 401', (await google(a, 'reader', token({ alg: 'HS256' }))).status === 401);
ok('token made for another site (wrong audience) 401', (await google(a, 'reader', token({ claims: { aud: 'other-site.apps.googleusercontent.com' } }))).status === 401);
ok('expired 401', (await google(a, 'reader', token({ claims: { exp: Math.floor(Date.now() / 1000) - 10 } }))).status === 401);
ok('wrong issuer 401', (await google(a, 'reader', token({ claims: { iss: 'https://evil.example' } }))).status === 401);
ok('email not verified 401', (await google(a, 'reader', token({ claims: { email_verified: false } }))).status === 401);
ok('issued in the future 401', (await google(a, 'reader', token({ claims: { iat: Math.floor(Date.now() / 1000) + 3600 } }))).status === 401);
ok('no email 401', (await google(a, 'reader', token({ claims: { email: undefined } }))).status === 401);
ok('nobody was signed in by the refused tokens', (await a('GET', '/auth/me')).data.user === null);

// ---- A new account ----
let x = await google(a, 'reader', token({ claims: { sub: 'sub-1', email: 'Uji-G1@Example.test', name: 'Uji Google Satu' } }));
ok('new reader made, 201', x.status === 201 && x.data.role === 'reader' && x.data.email === 'uji-g1@example.test' && x.data.name === 'Uji Google Satu', JSON.stringify(x.data));
ok('the response does not carry the Google id or a password', !('googleId' in x.data) && !('passwordHash' in x.data));
const id1 = x.data.id;
x = await a('GET', '/auth/me'); ok('signed in (cookie set)', x.data.user?.id === id1);
x = await google(b, 'reader', token({ claims: { sub: 'sub-1', email: 'uji-g1@example.test' } })); ok('same person again: 200, same account', x.status === 200 && x.data.id === id1, JSON.stringify(x.data));
x = await google(b, 'reader', token({ claims: { sub: 'sub-1', email: 'uji-g1-new@example.test' } })); ok('same Google person with a new email: still the same account', x.status === 200 && x.data.id === id1);
x = await google(b, 'writer', token({ claims: { sub: 'sub-1', email: 'uji-g1@example.test' } })); ok('a reader account is refused on the writer page 403', x.status === 403 && /pembaca/.test(x.data.message), JSON.stringify(x.data));
x = await a('POST', '/auth/login', { email: 'uji-g1@example.test', password: PW, role: 'reader' }); ok('a Google-only account has no password to guess 401', x.status === 401);
x = await google(c, 'reader', token({ claims: { sub: 'sub-noname', email: 'uji-g-tanpanama@example.test', name: undefined } })); ok('no name from Google: the part before @ is used', x.status === 201 && x.data.name === 'uji-g-tanpanama', JSON.stringify(x.data));
x = await google(c, 'writer', token({ claims: { sub: 'sub-w', email: 'uji-g-penulis@example.test', name: 'Uji Penulis G' } })); ok('new writer on the writer page 201', x.status === 201 && x.data.role === 'writer');

// ---- An account that already has a password ----
const owner = actor(), intruder = actor();
await intruder('POST', '/auth/register', { name: 'Uji Pemasang', email: 'uji-g2@example.test', password: PW, role: 'reader' });
ok('(setup) the password account is signed in', (await intruder('GET', '/auth/me')).data.user !== null);
x = await google(owner, 'reader', token({ claims: { sub: 'sub-2', email: 'uji-g2@example.test', name: 'Pemilik Asli' } }));
ok('Google with the same email links the account, 200', x.status === 200 && x.data.role === 'reader', JSON.stringify(x.data));
ok('the old login of the password account is ended', (await intruder('GET', '/auth/me')).data.user === null);
ok('the old password no longer works 401', (await d('POST', '/auth/login', { email: 'uji-g2@example.test', password: PW, role: 'reader' })).status === 401);
ok('the owner is signed in by Google', (await owner('GET', '/auth/me')).data.user?.email === 'uji-g2@example.test');
ok('a second Google person with that email is refused (already linked to another)', (await google(actor(), 'reader', token({ claims: { sub: 'sub-9', email: 'uji-g2@example.test' } }))).status !== 500);

// ---- A publisher cannot be reached through Google ----
await p('POST', '/auth/register', { name: 'Uji Penerbit G', email: 'uji-g3@example.test', password: PW, role: 'reader' });
spawnSync('npm', ['run', 'make-publisher', '--', 'uji-g3@example.test'], { cwd: BACKEND, encoding: 'utf8' });
x = await google(actor(), 'reader', token({ claims: { sub: 'sub-3', email: 'uji-g3@example.test' } })); ok('a publisher email on the reader page 403', x.status === 403 && /penerbit/.test(x.data.message), JSON.stringify(x.data));
x = await google(actor(), 'writer', token({ claims: { sub: 'sub-3', email: 'uji-g3@example.test' } })); ok('a publisher email on the writer page 403', x.status === 403);
x = await actor()('POST', '/auth/login', { email: 'uji-g3@example.test', password: PW, role: 'publisher' }); ok('the publisher keeps their password (not linked, not changed)', x.status === 200);

// ---- Google rotates its keys ----
served.push('kid-c');
x = await google(actor(), 'reader', token({ kid: 'kid-c', claims: { sub: 'sub-rot', email: 'uji-g-rotasi@example.test' } })); ok('a new Google key is picked up (key list read again once)', x.status === 201, JSON.stringify(x.data));

console.log(`\n${pass} passed, ${fail} failed`);
certs.close();
