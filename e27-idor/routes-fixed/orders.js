// Read one order, fixed: the order with this id and this owner (E27, chapter 5's code card, byte for byte).
export default (app, { db, requireLogin }) => {
app.get("/orders/:id", requireLogin, async (req, res) => {
  const order = await db.get(
    "SELECT * FROM orders WHERE id = $1 AND owner_id = $2",
    [req.params.id, req.session.userId]);
  if (!order) return res.status(404).json({ error: "Not found" });
  res.json(order);
});
};
