import { test, expect } from 'vitest';
import { asUser } from './ssrf-helpers.js';

test("the picture form refuses localhost and the metadata address", async () => {
  for (const url of ["http://localhost/admin", "http://metadata.test/latest/meta-data/"]) {
    const res = await asUser("ana").post("/products/7/image-from-url", { url });
    expect(res.body.error).toBe("Refused: not a public address");
  }
});
