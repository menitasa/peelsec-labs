// A product picture from a URL, with a check on the URL's text: a block-list (E32, chapter 5's mistake).
export default (app, { requireLogin, pictures }) => {
app.post("/products/:id/image-from-url", requireLogin, async (req, res) => {
  const url = req.body.url;
  if (url.includes("localhost") || url.includes("127.0.0.1")) {   // the check looks at the text only
    return res.status(400).json({ error: "Blocked: this address isn't allowed" });
  }
  const answer = await fetch(url);
  const picture = await answer.arrayBuffer();
  if (!answer.headers.get("content-type")?.startsWith("image/")) {
    return res.status(400).type("text").send(
      `Not a picture (the address answered ${answer.status}):\n` + Buffer.from(picture).toString());
  }
  pictures.save(req.params.id, picture);
  res.json({ saved: true });
});
};
