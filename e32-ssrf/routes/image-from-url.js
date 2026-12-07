// A product picture from a URL: the server fetches the URL as typed (E32, chapter 2's code card, byte for byte between
// the export lines). The check off.
export default (app, { requireLogin, pictures }) => {
app.post("/products/:id/image-from-url", requireLogin, async (req, res) => {
  const answer = await fetch(req.body.url);   // the bug: any URL, as typed
  const picture = await answer.arrayBuffer();
  if (!answer.headers.get("content-type")?.startsWith("image/")) {
    return res.status(400).type("text").send(
      `Not a picture (the address answered ${answer.status}):\n` + Buffer.from(picture).toString());
  }
  pictures.save(req.params.id, picture);
  res.json({ saved: true });
});
};
