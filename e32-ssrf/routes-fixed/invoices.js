// An invoice file by name, fixed: the invoice with this name and this owner.
export default (app, { db, requireLogin }) => {
app.get("/invoices/:name", requireLogin, async (req, res) => {
  const invoice = await db.get(
    "SELECT * FROM invoices WHERE name = $1 AND owner_id = $2",
    [req.params.name, req.session.userId]);
  if (!invoice) return res.status(404).json({ error: "Not found" });
  res.type("pdf").send(invoice.pdf);
});
};
