// Order updates by webhook, fixed: the same checks as the picture route (routes-fixed/image-from-url.js), and the
// answer is never sent back. lookup, isPublicAddress and pinnedTo come from the lab's network (src/lab-network.js).
export default (app, { requireLogin, webhooks, lookup, isPublicAddress, pinnedTo }) => {
app.post("/account/webhook", requireLogin, async (req, res) => {
  const url = new URL(req.body.url);
  if (!["http:", "https:"].includes(url.protocol) || !["", "80", "443"].includes(url.port)) {
    return res.status(400).json({ error: "Refused: only http and https, usual ports" });
  }
  const addresses = await lookup(url.hostname, { all: true });
  if (!addresses.every(a => isPublicAddress(a.address))) {
    return res.status(400).json({ error: "Refused: not a public address" });
  }
  webhooks.save(req.session.userId, req.body.url);
  await fetch(url, { method: "POST", body: '{"test":true}', redirect: "manual",
    dispatcher: pinnedTo(addresses[0].address) });
  res.json({ message: "Saved. Test sent." });
});
};
