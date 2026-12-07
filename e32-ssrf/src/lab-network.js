// The lab's network (v0.3, E32 SSRF): how the shop's server, now an HTTP client, can reach only the lab's own stand-ins.
// - A lab resolver: the lab names get fixed answers (loopback for the inside, a documentation address for the picture
//   host); every other name gets no answer.
// - A table connector: a lab name and port -> a stand-in listening on 127.0.0.1 (an ephemeral port). The resolved address
//   is never dialled. Anything not in the table is refused BEFORE any socket opens: default deny, in every switch state.
// - It sits outside the handlers: install() sets Node's global fetch dispatcher once at start-up, so the weak card's
//   fetch(req.body.url) stays byte for byte. The fixed card's "connect to the checked address" is pinnedTo(address),
//   which goes through the same table (a handler-built undici Agent with its own lookup would dial for real).
// Tested on Node 26.10.0, whose fetch runs on undici 8.10.2, the version pinned here (package.json "engines").
import net from 'node:net';
import { EventEmitter } from 'node:events';
import { Agent, setGlobalDispatcher } from 'undici';
import ipaddr from 'ipaddr.js';

// The lab resolver's answers. Loopback can't leave this computer even if something failed open; 203.0.113.10 is reserved for
// documentation (RFC 5737) and never routed.
export const RESOLVER = {
  'localhost': '127.0.0.1',
  'stock.test': '127.0.0.2',
  'metadata.test': '127.0.0.3',
  'pics.test': '203.0.113.10',
};

// The one lab exception to the address check: this documentation address stands for "a public website" in the lab.
// A real fix accepts only public addresses (README, "Where the lab differs").
export const LAB_PUBLIC_STANDINS = new Set(['203.0.113.10']);

// Is this address on the public internet? The rule: what ipaddr.js 2.5.0 calls "unicast" (not loopback, private,
// link-local, reserved, ...), IPv4-mapped IPv6 converted to IPv4 first. Plus the lab's one stand-in, above.
export function isPublicAddress(ip) {
  let addr = ipaddr.parse(ip);
  if (addr.kind() === 'ipv6' && addr.isIPv4MappedAddress()) addr = addr.toIPv4Address();
  if (LAB_PUBLIC_STANDINS.has(addr.toString())) return true; // lab only: stands for the public internet
  return addr.range() === 'unicast';
}

// The kind of address, for What happened ("loopback", "private", "linkLocal", ...).
export function rangeOf(ip) {
  try { return ipaddr.process(ip).range(); } catch { return 'not an address'; }
}

export function createLabNetwork() {
  const table = new Map(); // "name:port" -> stand-in port on 127.0.0.1, filled when the stand-ins listen
  const events = new EventEmitter(); // 'connect' and 'refused' rows, for What happened and the tests
  const counts = { connects: 0, refused: 0 };

  // dns.promises.lookup's shape: lookup(host, { all: true }) -> [{ address, family }]. A bare address answers itself,
  // as the real lookup does. Any other name: ENOTFOUND.
  async function lookup(host, opts = {}) {
    const h = host.replace(/^\[|\]$/g, '');
    const address = net.isIP(h) ? h : RESOLVER[h];
    if (!address) throw Object.assign(new Error(`lab resolver: no answer for ${host}`), { code: 'ENOTFOUND' });
    const rec = { address, family: net.isIPv6(address) ? 6 : 4 };
    return opts.all ? [rec] : rec;
  }

  // The connector: refuse before any socket unless (http, name, port) is a table row. With pinnedIp, also refuse unless
  // the name's lab answer is the address the handler checked.
  const connector = pinnedIp => (opts, cb) => {
    const host = opts.hostname;
    const port = Number(opts.port) || (opts.protocol === 'https:' ? 443 : 80);
    const key = `${host}:${port}`;
    const row = opts.protocol === 'http:' ? table.get(key) : undefined;
    const refuse = why => { counts.refused++; events.emit('refused', { key, why }); cb(new Error(`${why}: ${opts.protocol}//${key}`)); };
    if (!row) return refuse('not in the lab');
    if (pinnedIp && RESOLVER[host] !== pinnedIp) return refuse('not the checked address');
    counts.connects++;
    events.emit('connect', { key, to: `127.0.0.1:${row}` });
    const s = net.connect({ host: '127.0.0.1', port: row });
    s.once('connect', () => cb(null, s)).once('error', e => cb(e));
  };

  const global = new Agent({ connect: connector() });
  const pinned = new Map(); // one Agent per checked address, reused, closed in close()
  const pinnedTo = ip => {
    if (!pinned.has(ip)) pinned.set(ip, new Agent({ connect: connector(ip) }));
    return pinned.get(ip);
  };

  return {
    table, events, counts, lookup, isPublicAddress, pinnedTo,
    install() { setGlobalDispatcher(global); },
    // Start-up self-probe: fetch must refuse a name that can't exist (.invalid, RFC 2606) with "not in the lab". If
    // Node's fetch ignored the lab's dispatcher, the weak card would fail open, so the lab refuses to start.
    async selfProbe() {
      try { await fetch('http://self-probe.invalid/'); } catch (e) {
        if (/^not in the lab/.test(e.cause?.message ?? '')) return true;
        throw new Error(`self-probe: fetch did not go through the lab's network (${e.cause?.message ?? e.message})`);
      }
      throw new Error('self-probe: fetch reached something outside the lab');
    },
    async close() { await Promise.all([global, ...pinned.values()].map(a => a.close().catch(() => {}))); pinned.clear(); },
  };
}
