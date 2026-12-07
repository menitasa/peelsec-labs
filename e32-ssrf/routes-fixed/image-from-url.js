// A product picture from a URL, fixed (E32, chapter 6's code card, byte for byte between the export lines): http or
// https on the usual ports only; every address the name resolves to must be public; connect only to the checked
// address; no redirects; only a picture is kept, and the answer's body is never sent back.
// lookup, isPublicAddress and pinnedTo come from the lab's network (src/lab-network.js): in your own code, lookup is
// node:dns/promises and pinnedTo is an undici Agent whose connect uses only the checked address.
export default (app, { requireLogin, pictures, lookup, isPublicAddress, pinnedTo }) => {
app.post("/products/:id/image-from-url", requireLogin, async (req, res) => {
  const url = new URL(req.body.url);
  if (!["http:", "https:"].includes(url.protocol) || !["", "80", "443"].includes(url.port)) {
    return res.status(400).json({ error: "Refused: only http and https, usual ports" });
  }
  const addresses = await lookup(url.hostname, { all: true });
  if (!addresses.every(a => isPublicAddress(a.address))) {
    return res.status(400).json({ error: "Refused: not a public address" });
  }
  const answer = await fetch(url, { redirect: "manual", dispatcher: pinnedTo(addresses[0].address) });
  if (answer.status >= 300 && answer.status < 400) {
    return res.status(400).json({ error: "Refused: redirect not followed" });
  }
  if (answer.status !== 200 || !answer.headers.get("content-type")?.startsWith("image/")) {
    return res.status(400).json({ error: "Refused: not a picture" });
  }
  pictures.save(req.params.id, await answer.arrayBuffer());
  res.json({ saved: true });
});
};
