// Start Lab Shop on this computer only: http://shop.test:8027 (listens on 127.0.0.1, never another address).
// shop.test reaches it only through Caido, whose DNS Rewrites map shop.test to 127.0.0.1 (no hosts file); without Caido,
// http://127.0.0.1:8027 works too. PORT picks another port. The lab never connects out.
import { createApp } from './app.js';

const port = Number(process.env.PORT || 8027);
createApp().listen(port, '127.0.0.1', () => {
  console.log(`Lab Shop: http://shop.test:${port} through Caido, or http://127.0.0.1:${port}  (the lab: /lab)`);
});
