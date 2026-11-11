// A local stand-in for Midtrans, only for testing our own code (docs/tools/api_test.mjs). It is NOT the real service.
// It makes a payment page address, answers the status API, and lets a test set a status: GET /__set/<order_id>/<status>.
// Run: node docs/tools/fake_midtrans.mjs   (port 5999)
import http from 'node:http';
const status = new Map();   // order_id -> transaction_status
const orders = new Map();   // order_id -> body
const KEY = 'test-server-key';
const server = http.createServer((req, res) => {
  let raw = ''; req.on('data', (c) => (raw += c));
  req.on('end', () => {
    const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    const expected = 'Basic ' + Buffer.from(KEY + ':').toString('base64');
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/__set/')) { const [, , id, st] = url.pathname.split('/'); status.set(id, st); return send(200, { ok: true }); }
    if (url.pathname === '/__orders') return send(200, [...orders.keys()]);
    if (url.pathname.startsWith('/__finish/')) return send(200, { finish: orders.get(url.pathname.split('/')[2])?.callbacks?.finish ?? null });
    if (req.headers.authorization !== expected) return send(401, { error: 'bad key' });
    if (req.method === 'POST' && url.pathname === '/snap') {
      const body = JSON.parse(raw);
      orders.set(body.transaction_details.order_id, body);
      status.set(body.transaction_details.order_id, 'pending');
      return send(201, { token: 'tok', redirect_url: `http://localhost:5999/pay/${body.transaction_details.order_id}` });
    }
    const m = url.pathname.match(/^\/v2\/([^/]+)\/status$/);
    if (m) { const st = status.get(m[1]); if (!st) return send(404, { status_code: '404' }); return send(200, { order_id: m[1], transaction_status: st, fraud_status: 'accept' }); }
    send(404, {});
  });
});
server.listen(5999, () => console.log('fake midtrans on 5999'));
