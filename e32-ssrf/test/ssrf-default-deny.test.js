// Default deny (E32, build test 2): in every URL check state, both fetching routes refuse a URL outside the lab's table
// with no socket opened. The socket guard (test/socket-guard.js) counts every dial and throws before any dial that
// isn't to 127.0.0.1, so this test fails closed. Never reaches example.com, 10.1.2.3 or 169.254.169.254.
import { test, expect } from 'vitest';
import { app, asUser } from './ssrf-helpers.js';

const net = app.labNetwork;
const dials = globalThis.__labDials;
const fetchDials = () => dials.filter(d => d.fromFetch).length;

test("default deny: a URL outside the lab opens no socket, in every switch state", async () => {
  expect(dials, 'socket guard loaded first').toBeDefined();
  const adminPort = net.table.get('localhost:80');
  const outside = ['http://example.com/', 'http://10.1.2.3/', 'http://169.254.169.254/latest/meta-data/',
    `http://127.0.0.1:${adminPort}/admin`, 'https://pics.test/lamp.png', 'http://pics.test:8080/lamp.png'];
  const ana = asUser('ana');
  await ana.signIn;
  for (const ssrf of ['off', 'text', 'on']) {
    await ana.agent.get(`/lab/set?ssrf=${ssrf}`);
    for (const route of ['/products/7/image-from-url', '/account/webhook']) {
      for (const url of outside) {
        const before = { dials: fetchDials(), connects: net.counts.connects };
        const res = await ana.agent.post(route).send({ url });
        expect(res.status, `${ssrf} ${route} ${url}`).toBeGreaterThanOrEqual(400);
        expect(res.text).not.toContain('inside only');
        expect(fetchDials() - before.dials, `sockets opened: ${ssrf} ${route} ${url}`).toBe(0);
        expect(net.counts.connects - before.connects).toBe(0);
      }
    }
  }
  // The fixed card's pinned helper is default deny too.
  const before = fetchDials();
  await expect(fetch('http://169.254.169.254/latest/meta-data/', { dispatcher: net.pinnedTo('203.0.113.10') }))
    .rejects.toMatchObject({ cause: { message: expect.stringMatching(/^not in the lab/) } });
  expect(fetchDials() - before).toBe(0);
  // The count does see a fetch's socket: a lab URL opens exactly one (so 0 above means none, not a blind counter).
  const b2 = fetchDials();
  await (await fetch('http://pics.test/lamp.png')).arrayBuffer();
  expect(fetchDials() - b2).toBe(1);
  // And the start-up self-probe passes.
  await expect(net.selfProbe()).resolves.toBe(true);
});
