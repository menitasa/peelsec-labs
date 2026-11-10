// The other actions on one order: change the delivery note, cancel (delete) it. No owner in either lookup.
export default (app, { db, requireLogin }) => {
app.patch("/orders/:id", requireLogin, async (req, res) => {
  await db.run(
    "UPDATE orders SET note = $1 WHERE id = $2",
    [req.body.note, req.params.id]);
  res.json({ ok: true });
});

app.delete("/orders/:id", requireLogin, async (req, res) => {
  await db.run(
    "DELETE FROM orders WHERE id = $1", [req.params.id]);
  res.json({ ok: true });
});
};
