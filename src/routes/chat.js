const router = require("express").Router();
const { v4: uuid } = require("uuid");
const rateLimit = require("express-rate-limit");
const { getDb } = require("../db");
const { chatWithAI } = require("../services/openai");
const { scoreSentiment } = require("../services/sentiment");
const { notifyEscalation } = require("../services/notify");
const { requireAuth, planLimits } = require("../middleware/auth");

const limiter = rateLimit({
  windowMs: 60 * 1000, max: 30,
  standardHeaders: "draft-7", legacyHeaders: false,
});

const MAX_MESSAGE_CHARS = 4000;

// Public widget endpoint
router.post("/", limiter, async (req, res) => {
  const { api_key, conversation_id, message, visitor_id, lead_name, lead_email, language } = req.body || {};
  if (!api_key || !message) return res.status(400).json({ error: "api_key and message required" });
  if (typeof message !== "string" || message.length > MAX_MESSAGE_CHARS) {
    return res.status(413).json({ error: `message must be ≤ ${MAX_MESSAGE_CHARS} characters` });
  }

  const db = getDb();
  const site = db.prepare("SELECT * FROM websites WHERE api_key = ?").get(api_key);
  if (!site) return res.status(404).json({ error: "Unknown api_key" });

  const owner = db.prepare("SELECT * FROM users WHERE id = ?").get(site.user_id);
  const month = new Date().toISOString().slice(0, 7);
  const used  = db.prepare("SELECT sessions_count FROM usage WHERE user_id = ? AND month = ?").get(owner.id, month)?.sessions_count || 0;
  const lim   = planLimits(owner.plan);
  if (used >= lim.sessions) return res.status(429).json({ error: "Monthly chat limit reached. Owner must upgrade." });

  let conv = conversation_id ? db.prepare("SELECT * FROM conversations WHERE id = ? AND website_id = ?").get(conversation_id, site.id) : null;
  const isNew = !conv;
  if (!conv) {
    const cid = uuid();
    db.prepare("INSERT INTO conversations (id,website_id,visitor_id,lead_name,lead_email,language) VALUES (?,?,?,?,?,?)")
      .run(cid, site.id, visitor_id || uuid(), lead_name || null, lead_email || null, language || "en");
    conv = db.prepare("SELECT * FROM conversations WHERE id = ?").get(cid);
    db.prepare("INSERT INTO usage (id,user_id,month,sessions_count) VALUES (?,?,?,1) ON CONFLICT(user_id,month) DO UPDATE SET sessions_count = sessions_count + 1")
      .run(uuid(), owner.id, month);
  }

  if (isNew && lead_email && !db.prepare("SELECT id FROM leads WHERE website_id = ? AND email = ?").get(site.id, lead_email)) {
    db.prepare("INSERT INTO leads (id,website_id,conversation_id,name,email) VALUES (?,?,?,?,?)")
      .run(uuid(), site.id, conv.id, lead_name || null, lead_email);
  }

  const history = db.prepare("SELECT role,content FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 20").all(conv.id).reverse();

  let result;
  try {
    result = await chatWithAI({
      db, websiteId: site.id, history, userMessage: message,
      language: conv.language || language || "en",
      widgetConfig: site.widget_config, visitorName: conv.lead_name,
    });
  } catch (e) {
    console.error("OpenAI error:", e.message);
    return res.status(502).json({ error: "AI temporarily unavailable" });
  }

  const ts = Math.floor(Date.now() / 1000);
  db.prepare("INSERT INTO messages (id,conversation_id,role,content,created_at) VALUES (?,?,?,?,?)").run(uuid(), conv.id, "user", message, ts);
  db.prepare("INSERT INTO messages (id,conversation_id,role,content,created_at) VALUES (?,?,?,?,?)").run(uuid(), conv.id, "assistant", result.reply, ts + 1);

  const allMsgs = db.prepare("SELECT role,content FROM messages WHERE conversation_id = ?").all(conv.id);
  const score   = scoreSentiment(allMsgs);
  const escalate = result.escalate || conv.human_takeover;

  db.prepare("UPDATE conversations SET sentiment_score=?, updated_at=?, human_takeover=?, status=? WHERE id=?")
    .run(score, ts, escalate ? 1 : 0, escalate ? "escalated" : "open", conv.id);

  if (result.escalate) {
    db.prepare("INSERT INTO knowledge_gaps (id,website_id,conversation_id,question,suggested_content,created_at) VALUES (?,?,?,?,?,?)")
      .run(uuid(), site.id, conv.id, message, result.suggestedContent || null, ts);
  }

  if (result.escalate && !conv.human_takeover) {
    notifyEscalation({
      ownerEmail: owner.email, conversationId: conv.id, visitorName: conv.lead_name,
      lastMessage: message, websiteName: site.name,
      baseUrl: process.env.BASE_URL || "http://localhost:3000",
      widgetConfig: site.widget_config,
    }).catch(() => {});
  }

  res.json({ conversation_id: conv.id, reply: result.reply, escalated: result.escalate, sentiment_score: score });
});

// Dashboard: messages of a conversation
router.get("/conversations/:convId/messages", requireAuth, (req, res) => {
  const db = getDb();
  const conv = db.prepare("SELECT * FROM conversations WHERE id = ?").get(req.params.convId);
  if (!conv) return res.status(404).json({ error: "Not found" });
  const site = db.prepare("SELECT id FROM websites WHERE id = ? AND user_id = ?").get(conv.website_id, req.user.id);
  if (!site) return res.status(403).json({ error: "Forbidden" });
  const msgs = db.prepare("SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC").all(conv.id);
  res.json({ conversation: conv, messages: msgs });
});

// Dashboard: human reply
router.post("/conversations/:convId/reply", requireAuth, (req, res) => {
  const { message } = req.body || {};
  if (!message) return res.status(400).json({ error: "message required" });
  if (typeof message !== "string" || message.length > MAX_MESSAGE_CHARS) {
    return res.status(413).json({ error: `message must be ≤ ${MAX_MESSAGE_CHARS} characters` });
  }
  const db = getDb();
  const conv = db.prepare("SELECT * FROM conversations WHERE id = ?").get(req.params.convId);
  if (!conv) return res.status(404).json({ error: "Not found" });
  const site = db.prepare("SELECT id FROM websites WHERE id = ? AND user_id = ?").get(conv.website_id, req.user.id);
  if (!site) return res.status(403).json({ error: "Forbidden" });
  db.prepare("INSERT INTO messages (id,conversation_id,role,content) VALUES (?,?,?,?)").run(uuid(), conv.id, "assistant", message);
  db.prepare("UPDATE conversations SET updated_at = ? WHERE id = ?").run(Math.floor(Date.now() / 1000), conv.id);
  res.json({ ok: true });
});

module.exports = router;
