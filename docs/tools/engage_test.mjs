// Tests the cover pictures (Cloudinary), ratings, comments, favorites, reads and the reader's page data, without Cloudinary:
// this script runs a local stand-in on port 5996 that checks the signature of every upload and delete, as Cloudinary does.
// (The signature rule is the one in lib/cloudinary.ts, so this shows the code is consistent, not that Cloudinary agrees:
// try one real upload once the keys are in backend/.env.) It writes to the REAL database with @example.test accounts and
// "Uji ..." works: delete them afterwards (docs/PROJECT.md, section 11).
//
// How to run (from the project folder):
//   in backend/, with a file test.env holding
//        CLOUDINARY_URL=cloudinary://test-key:test-secret@test-cloud
//        CLOUDINARY_API_URL=http://localhost:5996/v1_1/test-cloud
//        PORT=5001
//   run:  npx tsx watch --env-file=test.env server.ts      then:  node docs/tools/engage_test.mjs
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

const BASE = 'http://localhost:5001/api';
const BACKEND = fileURLToPath(new URL('../../backend', import.meta.url));
const PW = 'kata-sandi-uji-1';
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  -> ' + detail}`); };

// ---- The Cloudinary stand-in ----
const assets = new Map(); // public_id -> bytes
const calls = [];
const cloud = createServer((req, res) => {
  const chunks = []; req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    const body = Buffer.concat(chunks);
    const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    const boundary = /boundary=(.+)$/.exec(req.headers['content-type'] ?? '')?.[1];
    if (!boundary) return send(400, { error: { message: 'not multipart' } });
    const fields = {}; let file = null;
    for (const part of body.toString('latin1').split(`--${boundary}`).slice(1, -1)) {
      const [head, ...rest] = part.split('\r\n\r\n'); const content = rest.join('\r\n\r\n').replace(/\r\n$/, '');
      const name = /name="([^"]+)"/.exec(head)?.[1]; if (!name) continue;
      if (/filename=/.test(head)) file = Buffer.from(content, 'latin1'); else fields[name] = content;
    }
    const signed = Object.keys(fields).filter((k) => !['api_key', 'signature', 'file', 'cloud_name', 'resource_type'].includes(k)).sort().map((k) => `${k}=${fields[k]}`).join('&');
    const expected = createHash('sha1').update(signed + 'test-secret').digest('hex');
    if (fields.api_key !== 'test-key' || fields.signature !== expected) return send(401, { error: { message: 'Invalid Signature' } });
    if (req.url.endsWith('/image/upload')) {
      if (!file) return send(400, { error: { message: 'no file' } });
      assets.set(fields.public_id, file); calls.push(['upload', fields.public_id]);
      return send(200, { public_id: fields.public_id, secure_url: `http://localhost:5996/img/${fields.public_id}`, width: 600, height: 900, bytes: file.length });
    }
    if (req.url.endsWith('/image/destroy')) { calls.push(['destroy', fields.public_id]); const had = assets.delete(fields.public_id); return send(200, { result: had ? 'ok' : 'not found' }); }
    send(404, {});
  });
}).listen(5996);

function actor() {
  const jar = new Map();
  return async (method, path, body, headers = {}) => {
    const raw = Buffer.isBuffer(body);
    const res = await fetch(BASE + path, { method, headers: { ...(raw ? {} : { 'Content-Type': 'application/json' }), Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), ...headers }, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) });
    for (const c of res.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv.split('='); if (c.includes('Max-Age=0')) jar.delete(k); else jar.set(k, v); }
    return { status: res.status, data: await res.json().catch(() => ({})) };
  };
}
const anon = actor(), w = actor(), w2 = actor(), r = actor(), r2 = actor(), p = actor();
const email = (n) => `uji-${n}@example.test`;
for (const [a, n, role] of [[w, 'penulis', 'writer'], [w2, 'penulis2', 'writer'], [r, 'pembaca', 'reader'], [r2, 'pembaca2', 'reader'], [p, 'penerbit', 'reader']]) await a('POST', '/auth/register', { name: `Uji ${n}`, email: email(n), password: PW, role });
spawnSync('npm', ['run', 'make-publisher', '--', email('penerbit')], { cwd: BACKEND, encoding: 'utf8' });
await p('POST', '/auth/login', { email: email('penerbit'), password: PW, role: 'publisher' });

const png = (kb) => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(kb * 1024 - 8, 7)]);
const jpg = (kb) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(kb * 1024 - 4, 7)]);
const webp = (kb) => Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBP'), Buffer.alloc(kb * 1024 - 12, 7)]);
const type = (t) => ({ 'Content-Type': t });

// ---- Cover pictures ----
let x = await anon('GET', '/settings/public'); ok('the cover size limit is public (default 700 KB)', x.data.coverMaxKb === 700, JSON.stringify(x.data.coverMaxKb));
for (const bad of [0, 49, 5001, 'abc', 100.5]) ok(`settings reject a cover limit of ${bad}`, (await p('PUT', '/settings', { coverMaxKb: bad })).status === 400);
ok('the publisher sets the limit to 60 KB', (await p('PUT', '/settings', { coverMaxKb: 60 })).status === 200 && (await anon('GET', '/settings/public')).data.coverMaxKb === 60);

x = await w('POST', '/submissions', { title: 'Uji Sampul Satu', form: 'cyber', kind: 'cerpen', excerpt: 'Kutipan uji sampul.', body: 'Isi cerpen uji sampul yang cukup panjang untuk dikirim.' });
const id = x.data._id;
ok('cover: no login 401', (await anon('PUT', `/submissions/${id}/cover`, png(10), type('image/png'))).status === 401);
ok('cover: a reader 403', (await r('PUT', `/submissions/${id}/cover`, png(10), type('image/png'))).status === 403);
ok('cover: another writer 404', (await w2('PUT', `/submissions/${id}/cover`, png(10), type('image/png'))).status === 404);
ok('cover: not an image type 415', (await w('PUT', `/submissions/${id}/cover`, Buffer.from('hello'), type('text/plain'))).status === 415);
ok('cover: json body 415', (await w('PUT', `/submissions/${id}/cover`, { a: 1 })).status === 415);
ok('cover: says PNG but is not 415', (await w('PUT', `/submissions/${id}/cover`, Buffer.alloc(20 * 1024, 1), type('image/png'))).status === 415);
ok('cover: says JPEG but is PNG 415', (await w('PUT', `/submissions/${id}/cover`, png(10), type('image/jpeg'))).status === 415);
ok('cover: empty body 415', (await w('PUT', `/submissions/${id}/cover`, Buffer.alloc(0), type('image/png'))).status === 415);
x = await w('PUT', `/submissions/${id}/cover`, png(61), type('image/png')); ok('cover: 61 KB over a 60 KB limit 413', x.status === 413 && /60 KB/.test(x.data.message), JSON.stringify(x.data));
x = await w('PUT', `/submissions/${id}/cover`, Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(7 * 1024 * 1024)]), type('image/png')); ok('cover: 7 MB is refused before anything is read (413)', x.status === 413, String(x.status));
ok('nothing was stored for the refused pictures', assets.size === 0, String(assets.size));
x = await w('PUT', `/submissions/${id}/cover`, png(60), type('image/png')); ok('cover: a 60 KB PNG is accepted', x.status === 200 && x.data.url?.startsWith('http://localhost:5996/img/newlitera/covers/') && x.data.publicId, JSON.stringify(x.data));
const first = x.data.publicId;
ok('the stand-in checked the signature and kept the file', assets.has(first) && assets.get(first).length === 60 * 1024);
x = await w('GET', `/submissions/${id}`); ok('the manuscript carries the cover', x.data.cover?.publicId === first && x.data.cover?.width === 600);
x = await w('PUT', `/submissions/${id}/cover`, webp(30), type('image/webp')); ok('a WebP replaces it', x.status === 200 && x.data.publicId !== first);
const second = x.data.publicId; await new Promise((s) => setTimeout(s, 400));
ok('the old picture was deleted at Cloudinary (the storage does not fill up)', !assets.has(first) && assets.has(second) && calls.some((c) => c[0] === 'destroy' && c[1] === first), JSON.stringify([...assets.keys()]));
x = await w('PUT', `/submissions/${id}/cover`, jpg(30), type('image/jpeg')); ok('a JPEG replaces it', x.status === 200); const third = x.data.publicId; await new Promise((s) => setTimeout(s, 400));
ok('exactly one picture is stored for this manuscript', assets.size === 1 && assets.has(third), JSON.stringify([...assets.keys()]));
ok('remove the cover', (await w('DELETE', `/submissions/${id}/cover`)).status === 200 && (await w('GET', `/submissions/${id}`)).data.cover === undefined); await new Promise((s) => setTimeout(s, 400));
ok('the removed picture was deleted at Cloudinary', assets.size === 0);
x = await w('PUT', `/submissions/${id}/cover`, png(20), type('image/png')); const keep = x.data.publicId;
ok('send the manuscript', (await w('POST', `/submissions/${id}/submit`)).status === 200);
ok('a sent manuscript keeps its cover: replace 409', (await w('PUT', `/submissions/${id}/cover`, png(10), type('image/png'))).status === 409);
ok('a sent manuscript keeps its cover: remove 409', (await w('DELETE', `/submissions/${id}/cover`)).status === 409);
await p('POST', `/review/${id}/decision`, { status: 'accepted' });
x = await p('POST', `/review/${id}/publish`); const slug = x.data.workSlug; ok('published', x.status === 200 && slug, JSON.stringify(x.data).slice(0, 120));
x = await anon('GET', '/works'); const item = x.data.find((i) => i.slug === slug);
ok('the library list carries the cover and the counters', item?.cover?.publicId === keep && item.reads === 0 && item.ratingAvg === 0 && item.ratingCount === 0, JSON.stringify(item));
const doomed = (await w('POST', '/submissions', { title: 'Uji Sampul Dua', form: 'cyber', kind: 'puisi', excerpt: 'Kutipan.', body: 'Isi puisi uji yang cukup panjang untuk dikirim.' })).data._id;
const gone = (await w('PUT', `/submissions/${doomed}/cover`, png(10), type('image/png'))).data.publicId;
ok('deleting a draft deletes its picture too', (await w('DELETE', `/submissions/${doomed}`)).status === 200 && (await new Promise((s) => setTimeout(s, 400)), !assets.has(gone)));
ok('every upload and delete was signed correctly (the stand-in never said 401)', calls.length > 6);

// ---- Reads ----
ok('read: unknown work 404', (await anon('POST', '/works/tidak-ada/read')).status === 404);
x = await anon('POST', `/works/${slug}/read`); ok('read: counted', x.data.counted === true);
x = await anon('POST', `/works/${slug}/read`); ok('read: the same visitor again is not counted', x.data.counted === false);
ok('reads show in the list', (await anon('GET', '/works')).data.find((i) => i.slug === slug).reads === 1);

// ---- The paged list of all works (/works/list) ----
x = await anon('GET', '/works/list');
const allTotal = x.data.total;
ok('list: defaults are page 1 and 10 a page', x.status === 200 && x.data.page === 1 && x.data.per === 10 && x.data.items.length === Math.min(10, allTotal) && x.data.pages === Math.ceil(allTotal / 10) && allTotal >= 17, JSON.stringify({ ...x.data, items: x.data.items.length }));
ok('list: a card has what the list shows, and no text', x.data.items.every((i) => i.slug && i.title && i.form && !('body' in i) && !('nodes' in i) && !('status' in i)));
x = await anon('GET', '/works/list?per=5'); ok('list: 5 a page', x.data.per === 5 && x.data.items.length === 5 && x.data.pages === Math.ceil(allTotal / 5));
for (const [name, query, per] of [['a huge size is cut to 50', 'per=1000', 50], ['size 0 means 10', 'per=0', 10], ['a negative size means 10', 'per=-5', 10], ['text as a size means 10', 'per=abc', 10]]) { x = await anon('GET', `/works/list?${query}`); ok(`list: ${name}`, x.status === 200 && x.data.per === per, JSON.stringify(x.data.per)); }
for (const [name, query] of [['page 0 is page 1', 'hal=0'], ['a negative page is page 1', 'hal=-3'], ['text as a page is page 1', 'hal=abc']]) { x = await anon('GET', `/works/list?${query}`); ok(`list: ${name}`, x.status === 200 && x.data.page === 1); }
x = await anon('GET', '/works/list?hal=9999&per=5'); ok('list: a page past the end shows the last page', x.data.page === x.data.pages && x.data.items.length > 0, JSON.stringify({ page: x.data.page, pages: x.data.pages }));
// Every page together is the whole list, in the same order, with nothing twice.
const walk = async (per, urut) => { const first = await anon('GET', `/works/list?per=${per}&urut=${urut}`); let out = [...first.data.items]; for (let n = 2; n <= first.data.pages; n++) out = out.concat((await anon('GET', `/works/list?per=${per}&urut=${urut}&hal=${n}`)).data.items); return out; };
const byFive = await walk(5, 'reads'), byFifty = await walk(50, 'reads');
ok('list: all the pages of 5 together equal the list of 50 (same order, nothing missing or repeated)', byFive.length === allTotal && new Set(byFive.map((i) => i.slug)).size === allTotal && byFive.map((i) => i.slug).join() === byFifty.map((i) => i.slug).join());
const reads = byFifty.map((i) => i.reads ?? 0); ok('list: most read first', reads.every((n, i) => i === 0 || reads[i - 1] >= n));
const byNew = (await anon('GET', '/works/list?per=50&urut=new')).data.items.map((i) => i.createdAt); ok('list: newest first', byNew.every((d, i) => i === 0 || byNew[i - 1] >= d));
const titles = (await anon('GET', '/works/list?per=50&urut=title')).data.items.map((i) => i.title); const collator = new Intl.Collator('id'); ok('list: A to Z', titles.every((s, i) => i === 0 || collator.compare(titles[i - 1], s) <= 0), titles.slice(0, 5).join(' | '));
const rated = (await anon('GET', '/works/list?per=50&urut=rating')).data.items; const firstUnrated = rated.findIndex((i) => !i.ratingCount);
ok('list: rated works first, the best first; unrated ones after', (firstUnrated === -1 || rated.slice(firstUnrated).every((i) => !i.ratingCount)) && rated.slice(0, firstUnrated === -1 ? rated.length : firstUnrated).every((i, n, a) => n === 0 || (a[n - 1].ratingAvg ?? 0) >= (i.ratingAvg ?? 0)));
ok('list: a wrong order means the default (rating)', JSON.stringify((await anon('GET', '/works/list?per=50&urut=xx')).data.items.map((i) => i.slug)) === JSON.stringify(rated.map((i) => i.slug)));
x = await anon('GET', '/works/list?per=50&bentuk=hypertext'); ok('list: only hypertext', x.data.total > 0 && x.data.total < allTotal && x.data.items.every((i) => i.form === 'hypertext'));
x = await anon('GET', '/works/list?bentuk=nonsense'); ok('list: an unknown form is ignored', x.data.total === allTotal);
x = await anon('GET', '/works/list?cari=uji%20sampul'); ok('list: search by title, any case', x.data.total >= 1 && x.data.items.every((i) => /uji sampul/i.test(i.title)), JSON.stringify(x.data.items.map((i) => i.title)));
x = await anon('GET', '/works/list?cari=(%5B.*'); ok('list: a search with special characters is plain text, not an error', x.status === 200 && x.data.total === 0 && x.data.pages === 1);
x = await anon('GET', '/works/list?genre=tidak-ada'); ok('list: a genre nobody has gives an empty list, one page', x.status === 200 && x.data.total === 0 && x.data.items.length === 0 && x.data.pages === 1);
ok('list: needs no login', (await anon('GET', '/works/list')).status === 200);

// ---- Ratings ----
x = await anon('GET', `/works/${slug}/engage`); ok('engage summary for a visitor (no personal part)', x.status === 200 && x.data.mine === null && x.data.ratingCount === 0);
ok('rate: no login 401', (await anon('PUT', `/works/${slug}/rating`, { stars: 4 })).status === 401);
ok('rate: a writer 403', (await w('PUT', `/works/${slug}/rating`, { stars: 4 })).status === 403);
for (const bad of [0, 6, 2.5, '4', null]) ok(`rate: ${JSON.stringify(bad)} stars 400`, (await r('PUT', `/works/${slug}/rating`, { stars: bad })).status === 400);
ok('rate: unknown work 404', (await r('PUT', '/works/tidak-ada/rating', { stars: 4 })).status === 404);
x = await r('PUT', `/works/${slug}/rating`, { stars: 4 }); ok('rate: 4 stars', x.status === 200 && x.data.ratingAvg === 4 && x.data.ratingCount === 1 && x.data.mine.stars === 4, JSON.stringify(x.data));
x = await r2('PUT', `/works/${slug}/rating`, { stars: 2 }); ok('rate: a second reader makes the average 3', x.data.ratingAvg === 3 && x.data.ratingCount === 2);
x = await r('PUT', `/works/${slug}/rating`, { stars: 5 }); ok('rate: changing a rating does not count twice', x.data.ratingAvg === 3.5 && x.data.ratingCount === 2, JSON.stringify(x.data));
x = await r2('DELETE', `/works/${slug}/rating`); ok('rate: removing a rating', x.data.ratingAvg === 5 && x.data.ratingCount === 1 && x.data.mine.stars === null);
ok('the rating shows in the list', (await anon('GET', '/works')).data.find((i) => i.slug === slug).ratingAvg === 5);

// ---- Comments ----
ok('comment: no login 401', (await anon('POST', `/works/${slug}/comments`, { text: 'Bagus sekali' })).status === 401);
ok('comment: a writer 403', (await w('POST', `/works/${slug}/comments`, { text: 'Bagus sekali' })).status === 403);
ok('comment: too short 400', (await r('POST', `/works/${slug}/comments`, { text: 'a' })).status === 400);
ok('comment: too long 400', (await r('POST', `/works/${slug}/comments`, { text: 'x'.repeat(1001) })).status === 400);
ok('comment: unknown work 404', (await r('POST', '/works/tidak-ada/comments', { text: 'Bagus sekali' })).status === 404);
x = await r('POST', `/works/${slug}/comments`, { text: '  Bagus sekali, terima kasih.  ' }); ok('comment: written (trimmed)', x.status === 201 && x.data.text === 'Bagus sekali, terima kasih.' && x.data.canDelete === true, JSON.stringify(x.data));
const cid = x.data.id;
x = await r2('POST', `/works/${slug}/comments`, { text: '<b>Komentar kedua</b> dengan tag.' }); const cid2 = x.data.id;
x = await anon('GET', `/works/${slug}/comments`); ok('comments: anyone can read, newest first, with names', x.status === 200 && x.data.comments.length === 2 && x.data.comments[0].id === cid2 && x.data.comments[0].name === 'Uji pembaca2' && x.data.comments.every((c) => c.canDelete === false), JSON.stringify(x.data));
ok('comments: the text is kept as text (the page shows it escaped)', x.data.comments[0].text.includes('<b>'));
x = await r('GET', `/works/${slug}/comments`); ok('comments: the author can delete only their own', x.data.comments.find((c) => c.id === cid).canDelete === true && x.data.comments.find((c) => c.id === cid2).canDelete === false);
x = await p('GET', `/works/${slug}/comments`); ok('comments: the publisher can delete any', x.data.comments.every((c) => c.canDelete === true));
ok('comment: another reader cannot delete it 403', (await r2('DELETE', `/works/${slug}/comments/${cid}`)).status === 403);
ok('comment: no login 401', (await anon('DELETE', `/works/${slug}/comments/${cid}`)).status === 401);
ok('comment: unknown id 404', (await r('DELETE', `/works/${slug}/comments/aaaaaaaaaaaaaaaaaaaaaaaa`)).status === 404);
ok('comment: the author deletes', (await r('DELETE', `/works/${slug}/comments/${cid}`)).status === 200);
ok('comment: the publisher deletes', (await p('DELETE', `/works/${slug}/comments/${cid2}`)).status === 200 && (await anon('GET', `/works/${slug}/comments`)).data.comments.length === 0);
let statuses = []; for (let i = 0; i < 6; i++) statuses.push((await r('POST', `/works/${slug}/comments`, { text: `Komentar nomor ${i}` })).status);
ok('comment: at most 5 in 10 minutes, then 429', statuses.join() === '201,201,201,201,201,429', statuses.join());

// ---- Favorites (no consent needed) ----
ok('favorite: no login 401', (await anon('PUT', `/me/favorites/${slug}`)).status === 401);
ok('favorite: a writer 403', (await w('PUT', `/me/favorites/${slug}`)).status === 403);
ok('favorite: unknown work 404', (await r('PUT', '/me/favorites/tidak-ada')).status === 404);
ok('favorite: saved without any consent', (await r('PUT', `/me/favorites/${slug}`)).status === 200);
ok('favorite: twice is fine', (await r('PUT', `/me/favorites/${slug}`)).status === 200 && (await r('GET', '/me/favorites')).data.length === 1);
x = await r('GET', '/me/favorites/works'); ok('favorites as cards (cover, counters)', x.data.length === 1 && x.data[0].slug === slug && x.data[0].cover?.url && x.data[0].ratingAvg === 5 && x.data[0].reads === 1, JSON.stringify(x.data));
x = await r('GET', `/works/${slug}/engage`); ok('the reader sees their own stars, favorite and the comment count', x.data.mine.favorite === true && x.data.mine.stars === 5 && x.data.comments === 5, JSON.stringify(x.data));
ok('consent "no" only stops suggestions: the favorites stay', (await r('PUT', '/me/consent', { tracking: false })).status === 200 && (await r('GET', '/me/favorites')).data.length === 1);

// ---- History (the reader's own list: saved by default, no consent) ----
x = await r('GET', '/me/profile'); ok('profile says the history is on', x.data.historyOn === true, JSON.stringify(x.data));
ok('history: no login 401', (await anon('POST', '/me/history', { slug })).status === 401);
ok('history: a writer 403', (await w('POST', '/me/history', { slug })).status === 403);
ok('history: unknown work 404', (await r('POST', '/me/history', { slug: 'tidak-ada' })).status === 404);
ok('history: saved without any consent', (await r('POST', '/me/history', { slug })).data.saved === true);
ok('history: the same work twice is listed once', (await r('POST', '/me/history', { slug })).status === 200 && (await r('GET', '/me/history')).data.length === 1);
x = await r('GET', '/me/history'); ok('history as cards', x.data.length === 1 && x.data[0].slug === slug);
ok('history setting: bad answer 400', (await r('PUT', '/me/history/setting', { enabled: 'ya' })).status === 400);
ok('history setting: turned off', (await r('PUT', '/me/history/setting', { enabled: false })).data.historyOn === false && (await r('GET', '/me/profile')).data.historyOn === false);
ok('history off: nothing new is saved', (await r('POST', '/me/history', { slug: 'langit-nama' })).data.saved === false && (await r('GET', '/me/history')).data.length === 1);
x = await r('GET', '/me/summary'); ok('summary: history off, one work kept', x.data.historyOn === false && x.data.read === 1, JSON.stringify(x.data));
ok('history on again', (await r('PUT', '/me/history/setting', { enabled: true })).data.historyOn === true && (await r('POST', '/me/history', { slug: 'langit-nama' })).data.saved === true);
x = await r('GET', '/me/history'); ok('newest first', x.data.length === 2 && x.data[0].slug === 'langit-nama', JSON.stringify(x.data.map((i) => i.slug)));
ok('history: delete it', (await r('DELETE', '/me/history')).status === 200 && (await r('GET', '/me/history')).data.length === 0);
await r('POST', '/me/history', { slug });
await r('PUT', '/me/consent', { tracking: true });
x = await r('GET', '/me/summary'); ok('summary numbers', x.status === 200 && x.data.favorites === 1 && x.data.ratings === 1 && x.data.comments === 5 && x.data.read === 1 && x.data.name === 'Uji pembaca', JSON.stringify(x.data));
ok('summary: a writer 403', (await w('GET', '/me/summary')).status === 403);
x = await r('GET', '/me/activity'); ok('activity: my rating and my comments with their works', x.data.ratings.length === 1 && x.data.ratings[0].stars === 5 && x.data.comments.length === 5 && x.data.comments[0].work.slug === slug, JSON.stringify(x.data).slice(0, 200));
x = await r('GET', '/me/recommendations'); ok('recommendations still work (with consent)', x.status === 200);
await r('PUT', '/me/history/setting', { enabled: false });
ok('delete all my data: history, answer, favorites, and the history switch', (await r('DELETE', '/me/data')).status === 200 && (await r('GET', '/me/favorites')).data.length === 0 && (await r('GET', '/me/summary')).data.consent === null && (await r('GET', '/me/profile')).data.historyOn === true);
ok('ratings and comments are kept (public), removed one by one', (await r('GET', '/me/summary')).data.ratings === 1);

await p('PUT', '/settings', { coverMaxKb: 700 });
console.log(`\n${pass} passed, ${fail} failed`);
cloud.close();
