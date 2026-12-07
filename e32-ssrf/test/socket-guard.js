// Loaded first in every SSRF test file (vitest.config.js, setupFiles): counts every outgoing socket the lab's code opens
// (the server's fetches are marked fromFetch) with net.connect, net.createConnection or tls.connect, and throws BEFORE any dial to an address other than
// 127.0.0.1. So a test fails closed: even if the lab's network failed open, nothing would leave the computer.
import net from 'node:net';
import tls from 'node:tls';

const dials = (globalThis.__labDials ??= []);
for (const [mod, name] of [[net, 'connect'], [net, 'createConnection'], [tls, 'connect']]) {
  const orig = mod[name];
  if (orig.__guarded) continue;
  const guarded = function (...args) {
    const o = typeof args[0] === 'object' && args[0] !== null ? args[0] : { port: args[0], host: args[1] };
    const host = o.host ?? 'localhost';
    // fromFetch: opened by the server's fetch (the lab's network or undici), not by supertest's own request to the app
    dials.push({ to: `${host}:${o.port}`, fromFetch: /lab-network\.js|undici/.test(new Error().stack) });
    if (host !== '127.0.0.1') throw new Error(`socket guard: refused a dial to ${host}:${o.port}`);
    return orig.apply(this, args);
  };
  guarded.__guarded = true;
  mod[name] = guarded;
}
