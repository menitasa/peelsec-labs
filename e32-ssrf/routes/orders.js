// Read one order: the lookup by the ID alone (E27, chapter 2's code card, byte for byte between the export lines).
export default (app, { db, requireLogin }) => {
app.get("/orders/:id", requireLogin, async (req, res) => {
  const order = await db.get(
    "SELECT * FROM orders WHERE id = $1", [req.params.id]);
  res.json(order);
});
};
