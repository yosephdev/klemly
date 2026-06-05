const router = require("express").Router();
const { getDb } = require("../db");
const { requireAuth } = require("../middleware/auth");

router.use(requireAuth);

router.get("/", (req, res) => {
  const db = getDb();
  const siteIds = db.prepare("SELECT id FROM websites WHERE user_id = ?").all(req.user.id).map(s => s.id);
  if (!siteIds.length) return res.json([]);
  const ph = siteIds.map(() => "?").join(",");
  res.json(db.prepare(`SELECT l.*, w.name as website_name FROM leads l JOIN websites w ON w.id = l.website_id WHERE l.website_id IN (${ph}) ORDER BY l.captured_at DESC`).all(...siteIds));
});

router.get("/export.csv", (req, res) => {
  const db = getDb();
  const siteIds = db.prepare("SELECT id FROM websites WHERE user_id = ?").all(req.user.id).map(s => s.id);
  res.setHeader("Content-Disposition", `attachment; filename="leads-${Date.now()}.csv"`);
  res.type("text/csv");
  if (!siteIds.length) return res.send("name,email,website,date\n");
  const ph = siteIds.map(() => "?").join(",");
  const rows = db.prepare(`SELECT l.name, l.email, w.name as website_name, l.captured_at FROM leads l JOIN websites w ON w.id=l.website_id WHERE l.website_id IN (${ph}) ORDER BY l.captured_at DESC`).all(...siteIds);
  const esc = s => `"${(s || "").toString().replace(/"/g, '""')}"`;
  const csv = ["name,email,website,date", ...rows.map(l => [esc(l.name), esc(l.email), esc(l.website_name), new Date(l.captured_at * 1000).toISOString()].join(","))].join("\n");
  res.send(csv);
});

module.exports = router;
