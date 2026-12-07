// Change my name, fixed: the user from the session (E27, chapter 5's code card, byte for byte).
export default (app, { db, requireLogin }) => {
app.post("/profile", requireLogin, async (req, res) => {
  await db.run(
    "UPDATE users SET name = $1 WHERE id = $2",
    [req.body.name, req.session.userId]);
  res.json({ ok: true });
});
};
