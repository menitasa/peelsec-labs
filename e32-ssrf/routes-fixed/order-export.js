// Download one order as CSV, fixed: only an order this user owns.
export default (app, { db, requireLogin }) => {
app.get("/orders/:id/export", requireLogin, async (req, res) => {
  const order = await db.get(
    "SELECT * FROM orders WHERE id = $1 AND owner_id = $2",
    [req.params.id, req.session.userId]);
  if (!order) return res.status(404).json({ error: "Not found" });
  res.type("csv").send(`order,owner,items,total\n${order.number},${order.owner},"${order.items}",${order.total}\n`);
});
};
