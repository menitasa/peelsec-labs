// asUser("ben"): a test helper (not a library function) that signs in as the named test user, then sends the request.
// The lab runs inside the test, with the ownership check from CHECKS (off, read or on; off when not set).
import request from 'supertest';
import { createApp } from '../src/app.js';

const PASSWORDS = { ana: 'ana-lab-pass', ben: 'ben-lab-pass' };
const app = createApp({ checks: process.env.CHECKS || 'off' });

export function asUser(name) {
  const agent = request.agent(app);
  const signIn = agent.post('/login').type('form').send({ username: name, password: PASSWORDS[name] });
  return { get: path => signIn.then(() => agent.get(path)) };
}
