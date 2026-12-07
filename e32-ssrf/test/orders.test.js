import { test, expect } from 'vitest';
import { asUser } from './helpers.js';

test("Ben cannot read Ana's order", async () => {
  const res = await asUser("ben").get("/orders/1042");
  expect(res.status).toBe(404);
});
