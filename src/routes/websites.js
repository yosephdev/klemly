const router = require("express").Router();
const { v4: uuid } = require("uuid");
const { getDb } = require("../db");
const { requireAuth, planLimits } = require("../middleware/auth");

// Public config endpoint (no auth, used by widget) — declared BEFORE requireAuth so it stays public.
router.get("/public/:apiKey", (req, res) => {
  const db   = getDb();
  const site = db.prepare("SELECT id, name, widget_config FROM websites WHERE api_key = ?").get(req.params.apiKey);
  if (!site) return res.status(404).json({ error: "Not found" });
  const cfg = JSON.parse(site.widget_config);
  // Keep private server-side automations out of the public widget config.
  delete cfg.discountCode;
  delete cfg.slackWebhookUrl;
  delete cfg.discordWebhookUrl;
  delete cfg.emailNotifications;
  res.json({ name: site.name, widget_config: cfg });
});

router.use(requireAuth);

router.get("/", (req, res) => {
  const db    = getDb();
  const sites = db.prepare("SELECT * FROM websites WHERE user_id = ? ORDER BY created_at DESC").all(req.user.id);
  res.json(sites.map(s => ({ ...s, widget_config: JSON.parse(s.widget_config) })));
});

router.post("/", (req, res) => {
  const { name, domain } = req.body || {};
  if (!name || !domain) return res.status(400).json({ error: "name and domain required" });
  if (name.length > 80 || domain.length > 200) return res.status(400).json({ error: "name or domain too long" });

  const db    = getDb();
  const count = db.prepare("SELECT COUNT(*) as c FROM websites WHERE user_id = ?").get(req.user.id).c;
  const lim   = planLimits(req.user.plan);
  if (count >= lim.websites) return res.status(403).json({ error: `Plan allows max ${lim.websites} website(s). Upgrade to add more.` });

  const id      = uuid();
  const api_key = "kl_" + uuid().replace(/-/g, "");
  const cfg     = JSON.stringify({
    theme: "blue", botName: "AI Assistant",
    greeting: "Hi! How can I help you today?",
    discountCode: "", requireLead: true,
    tone: "friendly", languagePreference: "auto",
    slackWebhookUrl: "", discordWebhookUrl: "", emailNotifications: true,
  });
  db.prepare("INSERT INTO websites (id, user_id, name, domain, api_key, widget_config) VALUES (?,?,?,?,?,?)")
    .run(id, req.user.id, name, domain, api_key, cfg);
  const site = db.prepare("SELECT * FROM websites WHERE id = ?").get(id);
  res.status(201).json({ ...site, widget_config: JSON.parse(site.widget_config) });
});

router.put("/:id", (req, res) => {
  const db   = getDb();
  const site = db.prepare("SELECT * FROM websites WHERE id = ? AND user_id = ?").get(req.params.id, req.user.id);
  if (!site) return res.status(404).json({ error: "Not found" });
  const newCfg = req.body.widget_config ? JSON.stringify(req.body.widget_config) : site.widget_config;
  db.prepare("UPDATE websites SET name=?, domain=?, widget_config=? WHERE id=?")
    .run(req.body.name || site.name, req.body.domain || site.domain, newCfg, site.id);
  const updated = db.prepare("SELECT * FROM websites WHERE id = ?").get(site.id);
  res.json({ ...updated, widget_config: JSON.parse(updated.widget_config) });
});

router.delete("/:id", (req, res) => {
  const db   = getDb();
  const site = db.prepare("SELECT id FROM websites WHERE id = ? AND user_id = ?").get(req.params.id, req.user.id);
  if (!site) return res.status(404).json({ error: "Not found" });
  db.prepare("DELETE FROM websites WHERE id = ?").run(site.id);
  res.json({ ok: true });
});

module.exports = router;
