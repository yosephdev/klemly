const router = require("express").Router();
const { getDb } = require("../db");
const { requireAuth } = require("../middleware/auth");

router.use(requireAuth);

router.get("/", (req, res) => {
  const db = getDb();
  const siteIds = db.prepare("SELECT id FROM websites WHERE user_id = ?").all(req.user.id).map(s => s.id);
  if (!siteIds.length) return res.json([]);
  const ph = siteIds.map(() => "?").join(",");
  const { search, status, websiteId, page = 1 } = req.query;
  const per = 30, off = (parseInt(page) - 1) * per;
  let sql = `SELECT c.*, w.name as website_name FROM conversations c JOIN websites w ON w.id = c.website_id WHERE c.website_id IN (${ph})`;
  const args = [...siteIds];
  if (websiteId) { sql += " AND c.website_id = ?"; args.push(websiteId); }
  if (status)    { sql += " AND c.status = ?";     args.push(status); }
  if (search) {
    sql += " AND (c.lead_email LIKE ? OR c.lead_name LIKE ? OR c.id IN (SELECT DISTINCT conversation_id FROM messages WHERE content LIKE ?))";
    const q = `%${search}%`; args.push(q, q, q);
  }
  sql += ` ORDER BY c.updated_at DESC LIMIT ${per} OFFSET ${off}`;
  res.json(db.prepare(sql).all(...args));
});

router.get("/stats", (req, res) => {
  const db = getDb();
  const siteIds = db.prepare("SELECT id FROM websites WHERE user_id = ?").all(req.user.id).map(s => s.id);
  if (!siteIds.length) return res.json({ total: 0, escalated: 0, avgSentiment: 50, leads: 0, sessions_this_month: 0 });
  const ph = siteIds.map(() => "?").join(",");
  const row = db.prepare(`SELECT COUNT(*) as total, SUM(CASE WHEN status='escalated' THEN 1 ELSE 0 END) as escalated, COALESCE(AVG(sentiment_score),50) as avgSentiment FROM conversations WHERE website_id IN (${ph})`).get(...siteIds);
  const leads = db.prepare(`SELECT COUNT(*) as c FROM leads WHERE website_id IN (${ph})`).get(...siteIds).c;
  const month = new Date().toISOString().slice(0, 7);
  const sess  = db.prepare("SELECT sessions_count FROM usage WHERE user_id=? AND month=?").get(req.user.id, month)?.sessions_count || 0;
  res.json({ ...row, leads, sessions_this_month: sess });
});

router.delete("/:id", (req, res) => {
  const db = getDb();
  const row = db.prepare("SELECT c.id FROM conversations c JOIN websites w ON w.id=c.website_id WHERE c.id=? AND w.user_id=?").get(req.params.id, req.user.id);
  if (!row) return res.status(404).json({ error: "Not found" });
  db.prepare("DELETE FROM conversations WHERE id = ?").run(row.id);
  res.json({ ok: true });
});

module.exports = router;
