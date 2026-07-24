const router = require("express").Router();
const { getDb } = require("../db");
const { requireAuth, planLimits } = require("../middleware/auth");

router.use(requireAuth);

function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

function monthProgress() {
  const now = new Date();
  const day = now.getUTCDate();
  const days = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate();
  return { day, days };
}

function userSiteIds(db, userId) {
  return db.prepare("SELECT id FROM websites WHERE user_id = ?").all(userId).map(s => s.id);
}

router.get("/usage", (req, res) => {
  const db = getDb();
  const month = currentMonth();
  const used = db.prepare("SELECT sessions_count FROM usage WHERE user_id = ? AND month = ?").get(req.user.id, month)?.sessions_count || 0;
  const limit = planLimits(req.user.plan).sessions;
  const progress = monthProgress();
  const projected = progress.day > 0 ? Math.ceil((used / progress.day) * progress.days) : used;

  res.json({
    month,
    used,
    limit,
    remaining: Math.max(limit - used, 0),
    percent: limit ? Math.min(Math.round((used / limit) * 100), 100) : 0,
    projected,
    projected_percent: limit ? Math.min(Math.round((projected / limit) * 100), 100) : 0,
    days_remaining: Math.max(progress.days - progress.day, 0),
  });
});

router.get("/knowledge-gaps", (req, res) => {
  const db = getDb();
  const siteIds = userSiteIds(db, req.user.id);
  if (!siteIds.length) return res.json([]);

  const status = req.query.status || "open";
  const limit = Math.min(Math.max(parseInt(req.query.limit || "30", 10) || 30, 1), 100);
  const ph = siteIds.map(() => "?").join(",");
  const rows = db.prepare(`
    SELECT g.*, w.name AS website_name
    FROM knowledge_gaps g
    JOIN websites w ON w.id = g.website_id
    WHERE g.website_id IN (${ph}) AND g.status = ?
    ORDER BY g.created_at DESC
    LIMIT ?
  `).all(...siteIds, status, limit);

  res.json(rows);
});

router.patch("/knowledge-gaps/:id", (req, res) => {
  const status = req.body?.status;
  if (!["open", "resolved"].includes(status)) return res.status(400).json({ error: "status must be open or resolved" });

  const db = getDb();
  const row = db.prepare(`
    SELECT g.id
    FROM knowledge_gaps g
    JOIN websites w ON w.id = g.website_id
    WHERE g.id = ? AND w.user_id = ?
  `).get(req.params.id, req.user.id);
  if (!row) return res.status(404).json({ error: "Not found" });

  db.prepare("UPDATE knowledge_gaps SET status = ?, resolved_at = ? WHERE id = ?")
    .run(status, status === "resolved" ? Math.floor(Date.now() / 1000) : null, row.id);
  res.json({ ok: true });
});

module.exports = router;
