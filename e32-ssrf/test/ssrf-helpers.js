// asUser("ana"): a test helper (not a library function) that signs in as the named test user, then sends the request.
// The lab runs inside the test, with the URL check from SSRF (off, text or on; off when not set).
import request from 'supertest';
import { afterAll } from 'vitest';
import { createApp } from '../src/app.js';

const PASSWORDS = { ana: 'ana-lab-pass', ben: 'ben-lab-pass' };
export const app = createApp({ ssrf: process.env.SSRF || 'off' });
await app.ready;
afterAll(() => app.close());

export function asUser(name) {
  const agent = request.agent(app);
  const signIn = agent.post('/login').type('form').send({ username: name, password: PASSWORDS[name] });
  return {
    agent, signIn,
    get: path => signIn.then(() => agent.get(path)),
    post: (path, body) => signIn.then(() => agent.post(path).send(body)),
  };
}
