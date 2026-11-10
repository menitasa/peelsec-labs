// An invoice file by name: looked up by name in the database, never a file path built from the request.
export default (app, { db, requireLogin }) => {
app.get("/invoices/:name", requireLogin, async (req, res) => {
  const invoice = await db.get(
    "SELECT * FROM invoices WHERE name = $1", [req.params.name]);
  if (!invoice) return res.status(404).json({ error: "Not found" });
  res.type("pdf").send(invoice.pdf);
});
};
