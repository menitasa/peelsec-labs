// Download one order as CSV, by the ID alone.
export default (app, { db, requireLogin }) => {
app.get("/orders/:id/export", requireLogin, async (req, res) => {
  const order = await db.get(
    "SELECT * FROM orders WHERE id = $1", [req.params.id]);
  if (!order) return res.status(404).json({ error: "Not found" });
  res.type("csv").send(`order,owner,items,total\n${order.number},${order.owner},"${order.items}",${order.total}\n`);
});
};
