// The shop's "inside" (v0.3, E32 SSRF): stand-ins the lab runs, each an HTTP server on 127.0.0.1 at an ephemeral port,
// reached only through the lab's table connector (src/lab-network.js) under a lab name. None is a real service.
// - localhost:80      the inside admin page ("inside only", no login, read only)
// - stock.test:80     the inside stock service, with its own log of each visit (shown at /lab/inside-log)
// - metadata.test:80  an imitation of a cloud metadata service: AWS's paths, field names and 401 (IMDSv2), fake values
// - pics.test:80      the picture host, "a normal site on the internet": a made-up PNG and one fixed redirect
import http from 'node:http';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

// A small made-up PNG (a lamp on indigo), drawn in memory.
function lampPng() {
  const w = 160, h = 160, raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      let c = [59, 63, 196]; // indigo
      const shade = (y > 40 && y < 80) && Math.abs(x - 80) < 20 + (y - 40) * 0.6;
      const pole = y >= 80 && y < 130 && Math.abs(x - 80) < 4;
      const base = y >= 130 && y < 140 && Math.abs(x - 80) < 30;
      const glow = (x - 80) ** 2 + (y - 88) ** 2 < 14 ** 2;
      if (glow) c = [255, 236, 140]; if (shade) c = [246, 196, 60]; if (pole || base) c = [236, 238, 246];
      raw.set(c, y * (w * 3 + 1) + 1 + x * 3);
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
export const LAMP_PNG = lampPng();

// Fake keys, visibly fake: LAB-FAKE- values, not in AWS's key format. Only the four fields explain.md names.
const ROLE = 'lab-shop-picture-role';
const KEYS = {
  AccessKeyId: 'LAB-FAKE-ACCESS-KEY-ID-1234',
  SecretAccessKey: 'LAB-FAKE-SECRET-ACCESS-KEY-made-up-by-the-lab',
  Token: 'LAB-FAKE-SESSION-TOKEN-not-a-real-token',
  Expiration: '2030-01-01T00:00:00Z',
};

const text = (res, status, body, headers = {}) => {
  for (const [k, v] of Object.entries({ 'content-type': 'text/plain; charset=utf-8', ...headers })) res.setHeader(k, v); // readable at 'finish'
  res.statusCode = status; res.end(body);
};

// state: { imds: 'v1' | 'v2', stockLog: [] }. report(row): one served request, for What happened.
export function startInside({ state, report }) {
  const tokens = new Set();
  const standIns = {
    admin: (req, res) => {
      if (req.method === 'GET' && req.url === '/admin') {
        return text(res, 200, 'Lab Shop admin, inside only\n\nUsers:\n  1  Ana Lee   ana@shop.test\n  2  Ben Cole  ben@shop.test\n\nSetting: discount code for staff = LAB-STAFF-10 (made up)\n');
      }
      text(res, 404, 'Not found');
    },
    stock: (req, res) => {
      state.stockLog.unshift({ at: new Date().toTimeString().slice(0, 8), method: req.method, path: req.url, from: "the shop's server" });
      state.stockLog.length = Math.min(state.stockLog.length, 30);
      if (req.method === 'POST' && req.url === '/hook') { req.resume(); return text(res, 200, 'ok'); }
      if (req.method === 'GET' && req.url === '/') return text(res, 200, 'Stock service, inside only\n\nBlue mug     12\nTea sampler   4\nDesk lamp     7\nNotebook     30\n');
      text(res, 404, 'Not found');
    },
    metadata: (req, res) => {
      const url = req.url;
      if (req.method === 'PUT' && url === '/latest/api/token') {
        if (req.headers['x-forwarded-for']) return text(res, 403, 'Forbidden');
        const ttl = Number(req.headers['x-aws-ec2-metadata-token-ttl-seconds']);
        if (!(ttl >= 1 && ttl <= 21600)) return text(res, 400, 'Bad Request');
        const t = `LAB-FAKE-TOKEN-${crypto.randomBytes(6).toString('hex')}`; tokens.add(t);
        return text(res, 200, t);
      }
      if (req.method !== 'GET' || !url.startsWith('/latest/meta-data/')) return text(res, 404, 'Not Found');
      if (state.imds === 'v2' && !tokens.has(req.headers['x-aws-ec2-metadata-token'])) return text(res, 401, 'Unauthorized: no token (the lab\'s imitation of IMDSv2)');
      const answers = {
        '/latest/meta-data/': 'ami-id\nhostname\niam/\ninstance-id\nlocal-ipv4',
        '/latest/meta-data/ami-id': 'ami-LAB-FAKE-0000',
        '/latest/meta-data/hostname': 'lab-shop-server.test',
        '/latest/meta-data/instance-id': 'i-LAB-FAKE-0000',
        '/latest/meta-data/local-ipv4': '127.0.0.1',
        '/latest/meta-data/iam/': 'security-credentials/',
        '/latest/meta-data/iam/security-credentials/': ROLE,
        [`/latest/meta-data/iam/security-credentials/${ROLE}`]: JSON.stringify(KEYS, null, 2),
      };
      if (!(url in answers)) return text(res, 404, 'Not Found');
      text(res, 200, answers[url]);
    },
    pics: (req, res) => {
      if (req.method === 'GET' && req.url === '/lamp.png') { res.writeHead(200, { 'content-type': 'image/png' }); return res.end(LAMP_PNG); }
      // A fixed redirect to a fixed target: no parameter, so it can't send anyone anywhere else.
      if (req.method === 'GET' && req.url === '/r/admin') return text(res, 302, '', { location: 'http://localhost/admin' });
      text(res, 404, 'Not found');
    },
  };
  const NAMES = { admin: 'localhost:80', stock: 'stock.test:80', metadata: 'metadata.test:80', pics: 'pics.test:80' };
  const servers = {};
  const ready = Promise.all(Object.entries(standIns).map(([name, handler]) => new Promise(resolve => {
    const s = http.createServer((req, res) => {
      res.on('finish', () => report({ standIn: name, key: NAMES[name], method: req.method, path: req.url, status: res.statusCode,
        location: res.getHeader('location') || '' }));
      handler(req, res);
    });
    s.keepAliveTimeout = 1000;
    s.listen(0, '127.0.0.1', () => { s.unref(); servers[name] = s; resolve([NAMES[name], s.address().port]); });
  })));
  return {
    ready, // resolves to [["localhost:80", port], ...] for the table
    close: () => Promise.all(Object.values(servers).map(s => new Promise(r => { s.closeAllConnections(); s.close(() => r()); }))),
  };
}
