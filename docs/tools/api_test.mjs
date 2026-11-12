// The backend's API test: about 110 checks of settings, genres, manuscripts, payments, the catalog, likes and
// recommendations, using throw-away accounts (@example.test). It writes to the REAL database (Atlas), so clean up after:
// the accounts, manuscripts, orders, genres ("Uji ...") and the settings it made must be deleted (see docs/PROJECT.md, section 11).
//
// How to run (from the project folder):
//   1. node docs/tools/fake_midtrans.mjs                      (a local stand-in for Midtrans, port 5999)
//   2. in backend/, with a file test.env holding
//        MIDTRANS_SERVER_KEY=test-server-key
//        MIDTRANS_SNAP_URL=http://localhost:5999/snap
//        MIDTRANS_API_URL=http://localhost:5999
//        APP_URL=http://localhost:4173
//        PORT=5001
//      run:  npx tsx watch --env-file=test.env server.ts
//   3. node docs/tools/api_test.mjs
// The test changes the site settings (fee, Comfy Read prices, ad, look). It SAVES the real settings first, runs on the defaults, and
// PUTS THE REAL SETTINGS BACK at the end. If it stops half way, the settings stay changed: check /penerbit/pengaturan afterwards.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const BASE = 'http://localhost:5001/api';
const FAKE = 'http://localhost:5999';
const BACKEND = fileURLToPath(new URL('../../backend', import.meta.url));
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  -> ' + detail}`); };
function actor() {
  const jar = new Map();
  return async (method, path, body) => {
    const res = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') }, body: body === undefined ? undefined : JSON.stringify(body) });
    for (const c of res.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv.split('='); if (c.includes('Max-Age=0')) jar.delete(k); else jar.set(k, v); }
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  };
}
const PW = 'kata-sandi-uji-1';
const anon = actor(), w = actor(), w2 = actor(), r = actor(), r2 = actor(), p = actor();
const email = (n) => `uji-${n}@example.test`;
async function signup(a, n, role) { const x = await a('POST', '/auth/register', { name: `Uji ${n}`, email: email(n), password: PW, role }); if (x.status !== 201) throw new Error('signup ' + n + ' ' + JSON.stringify(x)); }
await signup(w, 'penulis', 'writer'); await signup(w2, 'penulis2', 'writer'); await signup(r, 'pembaca', 'reader'); await signup(r2, 'pembaca2', 'reader'); await signup(p, 'penerbit', 'reader');
spawnSync('npm', ['run', 'make-publisher', '--', email('penerbit')], { cwd: BACKEND, encoding: 'utf8' });
ok('publisher login', (await p('POST', '/auth/login', { email: email('penerbit'), password: PW, role: 'publisher' })).status === 200);

// Save the real settings, then start from the defaults (the test below expects them). They are put back at the end.
const keep = (await p('GET', '/settings')).data;
const savedSettings = { premiumFee: keep.premiumFee ?? null, comfyPlans: keep.comfyPlans, ads: keep.ads, theme: keep.theme };
await p('PUT', '/settings', {
  premiumFee: null, comfyPlans: [{ months: 1, price: null }, { months: 2, price: null }, { months: 3, price: null }],
  ads: { enabled: false, cooldownMinutes: 5, skipAfterSeconds: 5, title: '', text: '', href: '' },
  theme: { accent: '', accentDark: '', gold: '', goldDark: '', motion: 'full', showInvite: true, showAbout: true },
});

// ---------- Settings ----------
let x = await anon('GET', '/settings/public');
ok('public settings: defaults', x.status === 200 && x.data.premiumFee === null && x.data.comfyPlans.length === 3 && x.data.ads.enabled === false && x.data.theme.motion === 'full', JSON.stringify(x.data));
ok('public settings hide the ad text while off', !('title' in x.data.ads));
ok('full settings: no login 401', (await anon('GET', '/settings')).status === 401);
ok('full settings: writer 403', (await w('GET', '/settings')).status === 403);
ok('full settings: publisher 200', (await p('GET', '/settings')).status === 200);
ok('settings update: writer 403', (await w('PUT', '/settings', { premiumFee: 1000 })).status === 403);
for (const [name, body] of [
  ['negative fee', { premiumFee: -5 }], ['text fee', { premiumFee: 'abc' }], ['fraction fee', { premiumFee: 10.5 }],
  ['two plans', { comfyPlans: [{ months: 1, price: 1 }, { months: 2, price: 1 }] }],
  ['wrong months', { comfyPlans: [{ months: 1, price: 1 }, { months: 3, price: 1 }, { months: 2, price: 1 }] }],
  ['ad on without text', { ads: { enabled: true, cooldownMinutes: 5, skipAfterSeconds: 5, title: '', text: '', href: '' } }],
  ['ad bad link', { ads: { enabled: false, cooldownMinutes: 5, skipAfterSeconds: 5, title: 'a', text: '', href: 'javascript:alert(1)' } }],
  ['ad cooldown huge', { ads: { enabled: false, cooldownMinutes: 99999, skipAfterSeconds: 5, title: '', text: '', href: '' } }],
  ['bad hex', { theme: { accent: 'green', accentDark: '', gold: '', goldDark: '', motion: 'full', showInvite: true, showAbout: true } }],
  ['pale accent', { theme: { accent: '#ffffcc', accentDark: '', gold: '', goldDark: '', motion: 'full', showInvite: true, showAbout: true } }],
  ['dark accent at night', { theme: { accent: '', accentDark: '#101010', gold: '', goldDark: '', motion: 'full', showInvite: true, showAbout: true } }],
  ['bad motion', { theme: { accent: '', accentDark: '', gold: '', goldDark: '', motion: 'wild', showInvite: true, showAbout: true } }],
  ['empty update', {}],
]) ok(`settings reject: ${name}`, (await p('PUT', '/settings', body)).status === 400);
x = await p('PUT', '/settings', {
  premiumFee: 50000, comfyPlans: [{ months: 1, price: 20000 }, { months: 2, price: null }, { months: 3, price: 50000 }],
  ads: { enabled: true, cooldownMinutes: 5, skipAfterSeconds: 4, title: 'Uji iklan', text: 'Isi iklan uji', href: 'https://example.test/promo' },
  theme: { accent: '#1b4d34', accentDark: '#d8e8dc', gold: '#8a6212', goldDark: '#e3c06a', motion: 'quiet', showInvite: true, showAbout: false },
});
ok('settings update ok', x.status === 200 && x.data.premiumFee === 50000, JSON.stringify(x.data).slice(0, 200));
x = await anon('GET', '/settings/public');
ok('public settings show the new values', x.data.premiumFee === 50000 && x.data.ads.enabled && x.data.ads.title === 'Uji iklan' && x.data.theme.motion === 'quiet' && x.data.theme.showAbout === false && x.data.comfyPlans[1].price === null);
x = await p('PUT', '/settings', { premiumFee: null });
ok('a partial update keeps the rest', x.data.premiumFee === null && x.data.ads.title === 'Uji iklan');
await p('PUT', '/settings', { premiumFee: 50000 });

// ---------- Genres ----------
ok('genres empty (public)', (await anon('GET', '/genres')).data.length === 0);
ok('genre create: writer 403', (await w('POST', '/genres', { name: 'Uji Romansa' })).status === 403);
ok('genre create: short name 400', (await p('POST', '/genres', { name: 'a' })).status === 400);
x = await p('POST', '/genres', { name: 'Uji Romansa' }); ok('genre create', x.status === 201 && x.data.slug === 'uji-romansa', JSON.stringify(x.data));
ok('genre duplicate 409', (await p('POST', '/genres', { name: 'uji romansa' })).status === 409 || (await p('POST', '/genres', { name: 'Uji Romansa' })).status === 409);
await p('POST', '/genres', { name: 'Uji Keluarga' }); await p('POST', '/genres', { name: 'Uji Misteri' }); await p('POST', '/genres', { name: 'Uji Sejarah' });
ok('genres listed (public)', (await anon('GET', '/genres')).data.length === 4);
x = await p('PUT', '/genres/uji-sejarah', { name: 'Uji Sejarah Lama' }); ok('genre rename keeps slug', x.status === 200 && x.data.slug === 'uji-sejarah' && x.data.name === 'Uji Sejarah Lama');
ok('genre rename to a taken name 409', (await p('PUT', '/genres/uji-sejarah', { name: 'Uji Misteri' })).status === 409);
ok('genre usage needs publisher', (await w('GET', '/genres/usage')).status === 403 && (await p('GET', '/genres/usage')).status === 200);

// ---------- Manuscripts with genres ----------
const cyberBody = { title: 'Uji Cerpen Gratis', form: 'cyber', kind: 'cerpen', excerpt: 'Kutipan uji.', body: 'Isi cerpen uji yang cukup panjang untuk dikirim.' };
ok('draft with unknown genre 400', (await w('POST', '/submissions', { ...cyberBody, genres: ['tidak-ada'] })).status === 400);
ok('draft with 4 genres 400', (await w('POST', '/submissions', { ...cyberBody, genres: ['uji-romansa', 'uji-keluarga', 'uji-misteri', 'uji-sejarah'] })).status === 400);
x = await w('POST', '/submissions', { ...cyberBody, genres: ['uji-romansa', 'uji-keluarga'] }); const cyberId = x.data._id;
ok('draft with genres saved', x.status === 201 && x.data.genres.length === 2, JSON.stringify(x.data));
x = await w('POST', '/submissions', { ...cyberBody, title: 'Uji Tanpa Genre' }); const noGenreId = x.data._id;
x = await w('POST', `/submissions/${noGenreId}/submit`); ok('sending without a genre is refused (a list exists)', x.status === 400 && /genre/i.test(x.data.message), JSON.stringify(x.data));
x = await w('POST', `/submissions/${cyberId}/submit`); ok('cyber manuscript sent', x.status === 200);
const nodes = [{ id: 'awal', text: 'Pintu uji terbuka. [[Masuk|dalam]]', choices: [] }, { id: 'dalam', text: 'Kamu di dalam. Selesai.', choices: [], ending: 'Selesai' }];
x = await w('POST', '/submissions', { title: 'Uji Hypertext Premium', form: 'hypertext', kind: 'hyperfiction', excerpt: 'Kutipan hypertext uji.', nodes, genres: ['uji-misteri'] }); const hyperId = x.data._id;
ok('hypertext draft saved', x.status === 201, JSON.stringify(x.data).slice(0, 200));
ok('hypertext sent', (await w('POST', `/submissions/${hyperId}/submit`)).status === 200);

// ---------- Publisher: accept, and the premium fee ----------
ok('accept cyber', (await p('POST', `/review/${cyberId}/decision`, { status: 'accepted' })).status === 200);
x = await p('POST', `/review/${cyberId}/publish`); ok('cyber publishes with no payment; genres copied', x.status === 200 && x.data.workSlug, JSON.stringify(x.data).slice(0, 200));
const cyberSlug = x.data.workSlug;
x = await anon('GET', '/works'); const wk = x.data.find((i) => i.slug === cyberSlug);
ok('public library shows the work with its genres', wk && wk.genres.join() === 'uji-romansa,uji-keluarga', JSON.stringify(wk));
ok('accept hypertext', (await p('POST', `/review/${hyperId}/decision`, { status: 'accepted' })).status === 200);
x = await p('POST', `/review/${hyperId}/publish`); ok('hypertext cannot be published before it is paid', x.status === 409 && /premium/i.test(x.data.message), JSON.stringify(x.data));
x = await w('POST', `/payments/premium/${cyberId}`); ok('a free (cyber) manuscript has nothing to pay', x.status === 409 || x.status === 404, JSON.stringify(x.data));
ok('another writer cannot pay for it', (await w2('POST', `/payments/premium/${hyperId}`)).status === 404);
ok('a reader cannot pay for it', (await r('POST', `/payments/premium/${hyperId}`)).status === 403);
x = await w('POST', `/payments/premium/${hyperId}`); ok('pay: order and payment link', x.status === 201 && x.data.redirectUrl?.startsWith(FAKE) && x.data.amount === 50000 && x.data.status === 'pending', JSON.stringify(x.data));
const order1 = x.data.orderId;
x = await w('POST', `/payments/premium/${hyperId}`); ok('pay twice: the same order is reused', x.status === 200 && x.data.orderId === order1, JSON.stringify(x.data));
x = await w('GET', `/payments/orders/${order1}`); ok('order is pending while unpaid', x.status === 200 && x.data.status === 'pending');
ok('another user cannot read the order', (await r('GET', `/payments/orders/${order1}`)).status === 404);
await fetch(`${FAKE}/__set/${order1}/settlement`);
x = await w('GET', `/payments/orders/${order1}`); ok('after Midtrans says settlement, the order is paid (status API)', x.data.status === 'paid', JSON.stringify(x.data));
x = await w('GET', `/submissions/${hyperId}`); ok('manuscript status is paid', x.data.status === 'paid', x.data.status);
x = await p('POST', `/review/${hyperId}/publish`); ok('now it can be published', x.status === 200 && x.data.workSlug, JSON.stringify(x.data).slice(0, 150));
const hyperSlug = x.data.workSlug;
ok('pay after paid is refused', (await w('POST', `/payments/premium/${hyperId}`)).status === 409);

// ---------- Notification (the signed message from Midtrans) ----------
const sign = (id, code, amount) => createHash('sha512').update(`${id}${code}${amount}test-server-key`).digest('hex');
x = await r('GET', '/me/profile'); ok('reader profile before', x.status === 200 && x.data.comfyUntil === null);
ok('comfy: writer refused (403)', (await w('POST', '/payments/comfy', { months: 1 })).status === 403);
ok('comfy: no login 401', (await anon('POST', '/payments/comfy', { months: 1 })).status === 401);
ok('comfy: unknown plan 400', (await r('POST', '/payments/comfy', { months: 9 })).status === 400);
ok('comfy: plan without a price 409', (await r('POST', '/payments/comfy', { months: 2 })).status === 409);
x = await r('POST', '/payments/comfy', { months: 1 }); ok('comfy: order made', x.status === 201 && x.data.amount === 20000 && x.data.months === 1, JSON.stringify(x.data));
const order2 = x.data.orderId;
ok('notification: no signature 403', (await anon('POST', '/payments/notification', { order_id: order2, status_code: '200', gross_amount: '20000.00', transaction_status: 'settlement' })).status === 403);
ok('notification: wrong signature 403', (await anon('POST', '/payments/notification', { order_id: order2, status_code: '200', gross_amount: '20000.00', transaction_status: 'settlement', signature_key: sign(order2, '200', '99999.00') })).status === 403);
ok('notification: right signature but wrong amount 400', (await anon('POST', '/payments/notification', { order_id: order2, status_code: '200', gross_amount: '10000.00', transaction_status: 'settlement', signature_key: sign(order2, '200', '10000.00') })).status === 400);
x = await r('GET', '/me/profile'); ok('still no plan after the refused notifications', x.data.comfyUntil === null);
ok('notification: pending changes nothing', (await anon('POST', '/payments/notification', { order_id: order2, status_code: '201', gross_amount: '20000.00', transaction_status: 'pending', signature_key: sign(order2, '201', '20000.00') })).status === 200 && (await r('GET', '/me/profile')).data.comfyUntil === null);
const note = { order_id: order2, status_code: '200', gross_amount: '20000.00', transaction_status: 'settlement', fraud_status: 'accept', signature_key: sign(order2, '200', '20000.00') };
ok('notification: paid accepted', (await anon('POST', '/payments/notification', note)).status === 200);
x = await r('GET', '/me/profile'); const until1 = x.data.comfyUntil; const days1 = (new Date(until1) - Date.now()) / 86400000;
ok('Comfy Read starts: about 30 days', until1 && days1 > 29.9 && days1 < 30.1, String(days1));
ok('the same notification again changes nothing (once only)', (await anon('POST', '/payments/notification', note)).status === 200 && (await r('GET', '/me/profile')).data.comfyUntil === until1);
x = await r('GET', '/auth/me'); ok('login info carries comfyUntil', x.data.user.comfyUntil === until1);
x = await r('POST', '/payments/comfy', { months: 3 }); const order3 = x.data.orderId;
await fetch(`${FAKE}/__set/${order3}/settlement`); await r('GET', `/payments/orders/${order3}`);
x = await r('GET', '/me/profile'); const days2 = (new Date(x.data.comfyUntil) - new Date(until1)) / 86400000;
ok('a second plan adds 90 days after the first ends', days2 > 89.9 && days2 < 90.1, String(days2));
x = await r2('POST', '/payments/comfy', { months: 1 }); const order4 = x.data.orderId;
await fetch(`${FAKE}/__set/${order4}/expire`); x = await r2('GET', `/payments/orders/${order4}`);
ok('an expired payment gives nothing', x.data.status === 'expired' && (await r2('GET', '/me/profile')).data.comfyUntil === null, JSON.stringify(x.data));

// ---------- Catalog (publisher: edit, unpublish) ----------
ok('catalog: no login 401, writer 403', (await anon('GET', '/catalog')).status === 401 && (await w('GET', '/catalog')).status === 403);
x = await p('GET', '/catalog'); ok('catalog lists the works', x.status === 200 && x.data.some((i) => i.slug === cyberSlug) && !('body' in x.data[0]));
x = await p('GET', `/catalog/${cyberSlug}`); ok('catalog gets one with its text', x.data.body?.length > 10);
const edit = { title: 'Uji Cerpen Gratis (sunting)', author: 'Uji Penulis', excerpt: 'Kutipan baru.', genres: ['uji-keluarga'], body: 'Isi yang sudah disunting oleh penerbit, cukup panjang.' };
ok('catalog edit: bad title 400', (await p('PUT', `/catalog/${cyberSlug}`, { ...edit, title: '' })).status === 400);
ok('catalog edit: short body 400', (await p('PUT', `/catalog/${cyberSlug}`, { ...edit, body: 'pendek' })).status === 400);
ok('catalog edit: unknown genre 400', (await p('PUT', `/catalog/${cyberSlug}`, { ...edit, genres: ['x-y'] })).status === 400);
ok('catalog edit: writer 403', (await w('PUT', `/catalog/${cyberSlug}`, edit)).status === 403);
x = await p('PUT', `/catalog/${cyberSlug}`, edit); ok('catalog edit ok, address stays', x.status === 200 && x.data.slug === cyberSlug && x.data.title.includes('sunting'));
x = await anon('GET', `/works/${cyberSlug}`); ok('readers see the edit', x.data.body.startsWith('Isi yang sudah disunting'));
x = await p('GET', `/catalog/${hyperSlug}`); const hn = x.data.nodes.map((n) => ({ id: n.id, text: n.text, choices: n.choices ?? [], ...(n.ending ? { ending: n.ending } : {}) }));
const hedit = { title: 'Uji Hypertext Premium', author: 'Uji Penulis', excerpt: 'Kutipan.', genres: [], nodes: hn };
ok('catalog edit hypertext ok', (await p('PUT', `/catalog/${hyperSlug}`, hedit)).status === 200);
ok('catalog edit hypertext with a broken link 400', (await p('PUT', `/catalog/${hyperSlug}`, { ...hedit, nodes: [{ ...hn[0], text: 'Tautan rusak [[ke mana|tidak-ada]]' }, hn[1]] })).status === 400);
x = await p('POST', `/catalog/${cyberSlug}/unpublish`); ok('unpublish', x.status === 200 && x.data.status === 'unpublished');
ok('writer list says the work was taken down', (await w('GET', '/submissions')).data.find((i) => i._id === cyberId)?.workStatus === 'unpublished');
ok('writer one manuscript says it too', (await w('GET', `/submissions/${cyberId}`)).data.workStatus === 'unpublished');
ok('publisher review list and page say it too', (await p('GET', '/review')).data.find((i) => i._id === cyberId)?.workStatus === 'unpublished' && (await p('GET', `/review/${cyberId}`)).data.workStatus === 'unpublished');
ok('unpublished work is gone from the public list and reader', !(await anon('GET', '/works')).data.some((i) => i.slug === cyberSlug) && (await anon('GET', `/works/${cyberSlug}`)).status === 404);
ok('catalog still lists it for the publisher', (await p('GET', '/catalog')).data.find((i) => i.slug === cyberSlug)?.status === 'unpublished');
ok('unpublish twice 409', (await p('POST', `/catalog/${cyberSlug}/unpublish`)).status === 409);
ok('republish', (await p('POST', `/catalog/${cyberSlug}/republish`)).status === 200 && (await anon('GET', `/works/${cyberSlug}`)).status === 200);
ok('writer list says published again; a manuscript not published has no workStatus', (await w('GET', '/submissions')).data.find((i) => i._id === cyberId)?.workStatus === 'published' && !(await w('GET', '/submissions')).data.some((i) => i.status !== 'published' && 'workStatus' in i));

// ---------- Reader data and recommendations ----------
// A favorite is the reader's own choice and needs no consent; remembering what was read, and recommendations, do.
ok('favorite needs no consent', (await r('PUT', `/me/favorites/${cyberSlug}`)).status === 200);
ok('consent: bad answer 400', (await r('PUT', '/me/consent', { tracking: 'ya' })).status === 400);
ok('consent: no login 401', (await anon('PUT', '/me/consent', { tracking: true })).status === 401);
ok('profile: not asked yet', (await r('GET', '/me/profile')).data.consent === null);
ok('history is the reader\'s own list: saved without consent', (await r('POST', '/me/history', { slug: 'langit-nama' })).data.saved === true);
ok('recommendations need consent (403)', (await r('GET', '/me/recommendations')).status === 403);
ok('consent given', (await r('PUT', '/me/consent', { tracking: true })).data.consent === true);
ok('favorite a missing work 404', (await r('PUT', '/me/favorites/tidak-ada-karya')).status === 404);
ok('favorite twice is fine', (await r('PUT', `/me/favorites/${cyberSlug}`)).status === 200 && (await r('GET', '/me/favorites')).data.length === 1);
ok('history', (await r('POST', '/me/history', { slug: 'langit-nama' })).status === 200 && (await r('POST', '/me/history', { slug: 'langit-nama' })).status === 200);
x = await r('GET', '/me/recommendations');
ok('recommendations: made from a favorite and a reading', x.status === 200 && x.data.basedOn.likes === 1 && x.data.basedOn.read === 1 && x.data.picks.length > 0, JSON.stringify(x.data).slice(0, 300));
ok('recommendations: never offer what was favorited or read', !x.data.picks.some((i) => i.slug === cyberSlug || i.slug === 'langit-nama'));
ok('recommendations: shared genre first, with a reason', x.data.picks[0].because !== null, JSON.stringify(x.data.picks[0]));
x = await r2('GET', '/me/recommendations'); ok('another reader without consent: 403 (nothing is shared)', x.status === 403);
await r2('PUT', '/me/consent', { tracking: true }); x = await r2('GET', '/me/recommendations');
ok('a reader with no signals gets the newest works, with no reason', x.status === 200 && x.data.picks.length > 0 && x.data.picks.every((i) => i.because === null));
ok('say no: stops the suggestions, keeps the favorites and the history', (await r('PUT', '/me/consent', { tracking: false })).status === 200 && (await r('GET', '/me/favorites')).data.length === 1 && (await r('GET', '/me/history')).data.length === 1 && (await r('GET', '/me/recommendations')).status === 403);
await r('PUT', '/me/consent', { tracking: true });
ok('delete all my data (history, answer, favorites)', (await r('DELETE', '/me/data')).status === 200 && (await r('GET', '/me/profile')).data.consent === null && (await r('GET', '/me/favorites')).data.length === 0);

// ---------- Genre delete takes it off works ----------
x = await p('GET', '/genres/usage'); ok('usage counts', x.data.find((g) => g.slug === 'uji-keluarga')?.works >= 1, JSON.stringify(x.data));
ok('genre delete: writer 403', (await w('DELETE', '/genres/uji-keluarga')).status === 403);
ok('genre delete', (await p('DELETE', '/genres/uji-keluarga')).status === 200);
x = await anon('GET', `/works/${cyberSlug}`); ok('deleted genre is taken off the work', !x.data.genres.includes('uji-keluarga'), JSON.stringify(x.data.genres));

ok('the real settings are put back', (await p('PUT', '/settings', savedSettings)).status === 200);

console.log(`\n${pass} passed, ${fail} failed`);
