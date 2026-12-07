// Change my name: the user taken from the request body (E27, chapter 3's code card, byte for byte).
export default (app, { db, requireLogin }) => {
app.post("/profile", requireLogin, async (req, res) => {
  await db.run(
    "UPDATE users SET name = $1 WHERE id = $2",
    [req.body.name, req.body.user_id]);
  res.json({ ok: true });
});
};
