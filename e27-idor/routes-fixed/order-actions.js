// The other actions on one order, fixed: each changes only an order this user owns, else 404.
export default (app, { db, requireLogin }) => {
app.patch("/orders/:id", requireLogin, async (req, res) => {
  const { changes } = await db.run(
    "UPDATE orders SET note = $1 WHERE id = $2 AND owner_id = $3",
    [req.body.note, req.params.id, req.session.userId]);
  if (!changes) return res.status(404).json({ error: "Not found" });
  res.json({ ok: true });
});

app.delete("/orders/:id", requireLogin, async (req, res) => {
  const { changes } = await db.run(
    "DELETE FROM orders WHERE id = $1 AND owner_id = $2",
    [req.params.id, req.session.userId]);
  if (!changes) return res.status(404).json({ error: "Not found" });
  res.json({ ok: true });
});
};
