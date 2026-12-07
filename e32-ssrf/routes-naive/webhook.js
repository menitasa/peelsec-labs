// Order updates by webhook, with a check on the URL's text: a block-list (E32, chapter 5's mistake).
export default (app, { requireLogin, webhooks }) => {
app.post("/account/webhook", requireLogin, async (req, res) => {
  const url = req.body.url;
  if (url.includes("localhost") || url.includes("127.0.0.1")) {   // the check looks at the text only
    return res.status(400).json({ error: "Blocked: this address isn't allowed" });
  }
  webhooks.save(req.session.userId, url);
  await fetch(url, { method: "POST", body: '{"test":true}' });
  res.json({ message: "Saved. Test sent." });
});
};
