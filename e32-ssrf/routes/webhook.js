// Order updates by webhook: save the URL, then send it a test (E32, chapter 3, the blind form). The check off.
export default (app, { requireLogin, webhooks }) => {
app.post("/account/webhook", requireLogin, async (req, res) => {
  webhooks.save(req.session.userId, req.body.url);
  // the bug: any URL, as typed
  await fetch(req.body.url, { method: "POST", body: '{"test":true}' });
  res.json({ message: "Saved. Test sent." });
});
};
