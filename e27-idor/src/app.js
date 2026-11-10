// Lab Shop: a made-up web shop for PeelSec's web security explainers (E27 IDOR first). Test users and sample data only.
// The routes that name an object come from the route files in routes/ (the weak ones, the code cards' bug) or
// routes-fixed/ (the fix). The switch on /lab picks which, live: the router is swapped in the running server, so every
// session stays signed in. No `if` inside a handler: each handler is the card's own text.
import express from 'express';
import session from 'express-session';
import { createDb, RANDOM_IDS } from './db.js';
import * as pages from './pages.js';

import ordersWeak from '../routes/orders.js';
import profileWeak from '../routes/profile.js';
import invoicesWeak from '../routes/invoices.js';
import actionsWeak from '../routes/order-actions.js';
import exportWeak from '../routes/order-export.js';
import ordersFixed from '../routes-fixed/orders.js';
import profileFixed from '../routes-fixed/profile.js';
import invoicesFixed from '../routes-fixed/invoices.js';
import actionsFixed from '../routes-fixed/order-actions.js';
import exportFixed from '../routes-fixed/order-export.js';

// Which file each part uses, per switch state. "read" = the ownership check on reads only (E27, chapter 6):
// the read, the export (a read too) and the invoice are fixed; the update, the delete and the profile stay weak.
const FILES = {
  orders:  { weak: ['routes/orders.js', ordersWeak], fixed: ['routes-fixed/orders.js', ordersFixed] },
  profile: { weak: ['routes/profile.js', profileWeak], fixed: ['routes-fixed/profile.js', profileFixed] },
  invoices: { weak: ['routes/invoices.js', invoicesWeak], fixed: ['routes-fixed/invoices.js', invoicesFixed] },
  actions: { weak: ['routes/order-actions.js', actionsWeak], fixed: ['routes-fixed/order-actions.js', actionsFixed] },
  export:  { weak: ['routes/order-export.js', exportWeak], fixed: ['routes-fixed/order-export.js', exportFixed] },
};
const PLAN = {
  off:  { orders: 'weak', profile: 'weak', invoices: 'weak', actions: 'weak', export: 'weak' },
  read: { orders: 'fixed', profile: 'weak', invoices: 'fixed', actions: 'weak', export: 'fixed' }, // export is a read too
  on:   { orders: 'fixed', profile: 'fixed', invoices: 'fixed', actions: 'fixed', export: 'fixed' },
};
export const CHECK_NAMES = { off: 'off', read: 'on read only', on: 'on' };

// Which part a request belongs to, for What happened.
function partOf(method, path) {
  if (/^\/orders\/[^/]+\/export$/.test(path)) return 'export';
  if (/^\/orders\/[^/]+$/.test(path)) return method === 'GET' ? 'orders' : 'actions';
  if (path === '/profile' && method === 'POST') return 'profile';
  if (/^\/invoices\/[^/]+$/.test(path)) return 'invoices';
  if (/^\/products\/[^/]+$/.test(path)) return 'products';
  return null;
}

// The browser's own visit to /orders/<id> (a navigation, or a request that prefers HTML) gets the order page.
const isPageVisit = req => req.get('sec-fetch-mode') === 'navigate' || req.accepts(['json', 'html']) === 'html';

export function createApp({ checks = 'off', ids = 'numbers' } = {}) {
  const db = createDb();
  const state = { checks, ids, happened: [], counter: 0 };
  db.seed(ids);
  const store = new session.MemoryStore();
  const app = express();
  app.disable('x-powered-by');
  app.set('etag', false);
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  app.use(session({
    name: 'session',                // the cookie the video shows: Cookie: session=...
    secret: 'peelsec-shop-lab-test-only',
    store,
    resave: false,
    saveUninitialized: false,
    // A readable session id, so the viewer sees "who" travel (a real one is long and random).
    genid: req => `${req.labUser || 'guest'}-${++state.counter}`,
    cookie: { httpOnly: true, sameSite: 'lax' },
  }));

  const requireLogin = (req, res, next) => {
    if (!req.session.userId) return res.status(401).json({ error: 'Sign in first' });
    next();
  };
  const me = req => req.session.userId && db.one('SELECT id, username, name FROM users WHERE id = $1', [req.session.userId]);

  // The routes that name an object, rebuilt when the switch changes.
  let current;
  const files = () => Object.fromEntries(Object.entries(PLAN[state.checks]).map(([k, v]) => [k, FILES[k][v][0]]));
  const build = () => {
    const r = express.Router();
    for (const [k, v] of Object.entries(PLAN[state.checks])) FILES[k][v][1](r, { db, requireLogin });
    current = r;
  };
  build();

  // What happened: who asked, which object, whose it is, was question 2 asked, what was sent back.
  const ownerName = id => (id === 0 ? 'the shop (public)' : db.one('SELECT name FROM users WHERE id = $1', [id])?.name.split(' ')[0] ?? '?');
  app.use((req, res, next) => {
    const part = partOf(req.method, req.path);
    if (!part || (part === 'orders' && isPageVisit(req))) return next(); // the order page itself names no data
    const who = me(req);
    let which = '', ownerId = null, thing = '';
    const seg = decodeURIComponent(req.path.split('/')[2] || '');
    if (part === 'orders' || part === 'actions' || part === 'export') {
      const o = db.one('SELECT number, owner_id FROM orders WHERE id = $1', [seg]);
      which = `order ${seg}`; ownerId = o ? o.owner_id : null; thing = o ? `order ${o.number}` : 'no such order';
    } else if (part === 'invoices') {
      const i = db.one('SELECT owner_id FROM invoices WHERE name = $1', [seg]);
      which = `invoice ${seg}`; ownerId = i ? i.owner_id : null; thing = i ? seg : 'no such invoice';
    } else if (part === 'profile') {
      const target = PLAN[state.checks].profile === 'fixed' ? req.session.userId : Number(req.body?.user_id);
      which = `profile of user ${target}`; ownerId = db.one('SELECT id FROM users WHERE id = $1', [target]) ? target : null;
      thing = ownerId ? 'profile' : 'no such user';
    } else if (part === 'products') {
      const p = db.one('SELECT name FROM products WHERE id = $1', [seg]);
      which = `product ${seg}`; ownerId = p ? 0 : null; thing = p ? `product ${seg} (${p.name})` : 'no such product';
    }
    const asked = part === 'products' ? 'Not needed (public page)'
      : PLAN[state.checks][part] === 'fixed' ? 'Yes (ownership check: on)' : `No (ownership check: ${CHECK_NAMES[state.checks]})`;
    res.on('finish', () => {
      const ok = res.statusCode < 300;
      const whose = ownerId == null ? 'nobody (it does not exist)' : ownerName(ownerId);
      let verdict;
      if (!ok) verdict = 'refused';
      else if (ownerId == null) verdict = 'nothing found';
      else if (ownerId === 0) verdict = 'public by design';
      else if (who && ownerId === who.id) verdict = 'your own';
      else verdict = "another user's object: IDOR";
      const did = { GET: 'Sent', POST: 'Changed', PATCH: 'Changed', DELETE: 'Deleted' }[req.method];
      const sent = !ok ? `${res.statusCode}, nothing of the object` : ownerId == null ? `${res.statusCode}, nothing` :
        `${did}: ${ownerId === 0 ? '' : whose + "'s "}${thing}`;
      state.happened.unshift({
        at: new Date().toTimeString().slice(0, 8), request: `${req.method} ${req.originalUrl}`,
        who: who ? `${who.name.split(' ')[0]} (from the cookie)` : 'nobody signed in', which, whose, asked,
        status: res.statusCode, sent, verdict,
      });
      state.happened.length = Math.min(state.happened.length, 30);
    });
    next();
  });

  // ---- The shop's pages (correct code, not part of the demo's switch) ----
  app.get('/', (req, res) => res.send(pages.home({ me: me(req), state, files: files() })));
  app.get('/login', (req, res) => res.send(pages.login({ me: me(req) })));
  app.post('/login', (req, res) => {
    const u = db.one('SELECT id, username, password FROM users WHERE username = $1', [String(req.body.username || '')]);
    if (!u || u.password !== req.body.password) return res.status(401).send(pages.login({ error: 'Wrong user or password.' }));
    req.labUser = u.username;
    req.session.regenerate(err => {
      if (err) return res.status(500).end();
      req.session.userId = u.id;
      res.redirect('/orders');
    });
  });
  app.post('/logout', (req, res) => req.session.destroy(() => res.redirect('/login')));
  app.get('/orders', (req, res) => {
    const m = me(req);
    if (!m) return res.redirect('/login');
    res.send(pages.myOrders({ me: m, orders: db.all('SELECT id, number, items, total FROM orders WHERE owner_id = $1', [m.id]) }));
  });
  // The order page: the browser's own visit to /orders/<id> gets a page, which fetches the order as JSON from the same
  // address (that request is the card's handler). Only a page visit (Accept: text/html, a navigation) comes here.
  app.get('/orders/:id', (req, res, next) => {
    if (!isPageVisit(req)) return next();
    if (!me(req)) return res.redirect('/login');
    res.send(pages.orderPage({ me: me(req), id: req.params.id }));
  });
  app.get('/profile', (req, res) => {
    const m = me(req);
    if (!m) return res.redirect('/login');
    res.send(pages.profile({ me: db.one('SELECT id, name, address FROM users WHERE id = $1', [m.id]) }));
  });
  app.get('/users/:id', (req, res) => {
    const u = db.one('SELECT id, name FROM users WHERE id = $1', [Number(req.params.id)]);
    if (!u) return res.status(404).send(pages.notFound());
    res.send(pages.userCard({ me: me(req), user: u }));
  });
  app.get('/products/:id', (req, res) => {
    const p = db.one('SELECT * FROM products WHERE id = $1', [Number(req.params.id)]);
    if (!p) return res.status(404).json({ error: 'Not found' });
    res.json(p);
  });

  // The routes that name an object (the switch picks the files).
  app.use((req, res, next) => current(req, res, next));

  // ---- The lab: the switches, the resets, what happened ----
  app.get('/lab', (req, res) => res.send(pages.lab({ me: me(req), state, files: files(), names: CHECK_NAMES })));
  app.get('/lab/set', (req, res) => {
    if (req.query.checks in PLAN) { state.checks = req.query.checks; build(); }
    if (req.query.ids === 'numbers' || req.query.ids === 'random') {
      if (req.query.ids !== state.ids) { state.ids = req.query.ids; db.seed(state.ids); }
    }
    res.redirect('/lab');
  });
  app.get('/lab/reset', (req, res) => {
    if ('all' in req.query) {
      state.checks = 'off'; state.ids = 'numbers'; state.happened.length = 0; build();
      db.seed(state.ids);
      return store.clear(() => res.redirect('/lab'));
    }
    db.seed(state.ids); // ?data: the sample data back, sessions kept
    res.redirect('/lab');
  });
  app.get('/lab/happened', (req, res) => res.send(pages.happened({ me: me(req), state, names: CHECK_NAMES })));
  app.get('/lab/state', (req, res) => res.json({ checks: state.checks, ids: state.ids, files: files() }));
  app.get('/lab/story', (req, res) => res.send(pages.story({ me: me(req), state, benId: state.ids === 'random' ? RANDOM_IDS[1043] : '1043' })));

  app.use((req, res) => res.status(404).send(pages.notFound()));
  return app;
}
