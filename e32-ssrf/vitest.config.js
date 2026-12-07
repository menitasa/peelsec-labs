// `npm test` runs E27's test card only (test/orders.test.js), as before v0.3. `npm run test:ssrf` runs E32's: the SSRF
// test card (test/ssrf.test.js) and the default-deny test (test/ssrf-default-deny.test.js).
import { configDefaults, defineConfig } from 'vitest/config';

const ssrf = process.env.npm_lifecycle_event === 'test:ssrf';
export default defineConfig({
  test: {
    exclude: [...configDefaults.exclude, ...(ssrf ? [] : ['test/ssrf*.test.js'])],
    setupFiles: ssrf ? ['test/socket-guard.js'] : [], // the socket guard, first, in every SSRF test file
  },
});
