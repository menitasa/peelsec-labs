// Start Lab Shop on this computer only: http://shop.test:8027 (listens on 127.0.0.1, never another address).
// shop.test reaches it only through Caido, whose DNS Rewrites map shop.test to 127.0.0.1 (no hosts file); without Caido,
// http://127.0.0.1:8027 works too. PORT picks another port. The lab never connects out: since v0.3 the shop's server
// fetches URLs, and the lab's network (src/lab-network.js) lets those fetches reach only the lab's own stand-ins.
// Before it listens, a self-probe checks that Node's fetch goes through the lab's network; if not, the lab won't start.
import { createApp } from './app.js';

const port = Number(process.env.PORT || 8027);
const app = createApp();
try {
  await app.ready;
  await app.labNetwork.selfProbe();
} catch (e) {
  console.error(`Lab Shop will not start: ${e.message}`);
  process.exit(1);
}
app.listen(port, '127.0.0.1', () => {
  console.log(`Lab Shop: http://shop.test:${port} through Caido, or http://127.0.0.1:${port}  (the lab: /lab)`);
});
