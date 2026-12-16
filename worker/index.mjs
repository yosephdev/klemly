// Klemly on Cloudflare Workers: Hono routes over D1 (data) and Vectorize (knowledge search).
// Mirrors the Express API in server.js/src so the dashboard and widget work unchanged.
import { Hono } from "hono";
import { cors } from "hono/cors";
import Stripe from "stripe";
import { extractText, getDocumentProxy } from "unpdf";
import {
  all, assertSafeUrl, chatWithAI, chunkText, currentMonth, deleteVectors, hashPassword, ingest,
  notifyEscalation, nowSec, one, parseConfig, placeholders, planLimits, rateLimit, requireAuth, run,
  scoreSentiment, signToken, userSiteIds, uuid, verifyPassword,
} from "./lib.mjs";

const app = new Hono();
const MAX_MESSAGE_CHARS = 4000;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN = 60 * 1000;

async function readBody(c) {
  const type = c.req.header("content-type") || "";
  try {
    if (type.includes("application/json")) return (await c.req.json()) || {};
    if (type.includes("form")) return await c.req.parseBody();
  } catch { /* fall through */ }
  return {};
}

const stripeClient = env => new Stripe(env.STRIPE_SECRET_KEY || "sk_test_unset", {
  httpClient: Stripe.createFetchHttpClient(),
});

app.onError((err, c) => {
  console.error("[klemly:error]", err?.stack || err?.message || err);
  return c.req.path.startsWith("/api/") ? c.json({ error: "Server error" }, 500) : c.text("Internal Server Error", 500);
});

// klemly.com -> www.klemly.com (this redirect used to live on Render).
app.use("*", async (c, next) => {
  const url = new URL(c.req.url);
  if (url.hostname === "klemly.com") {
    url.hostname = "www.klemly.com";
    return c.redirect(url.toString(), 301);
  }
  await next();
});

app.get("/health", c => c.json({ ok: true, version: "1.0.0", brand: "Klemly" }));

// ---------- Stripe webhook (needs the raw body) ----------
app.post("/api/stripe/webhook", async c => {
  const secret = c.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return c.text("Webhook secret not configured", 500);
  const raw = await c.req.text();
  let event;
  try {
    event = await stripeClient(c.env).webhooks.constructEventAsync(
      raw, c.req.header("stripe-signature"), secret, undefined, Stripe.createSubtleCryptoProvider());
  } catch (e) {
    return c.text(`Webhook Error: ${e.message}`, 400);
  }
  const db = c.env.DB;
  try {
    const obj = event.data.object;
    if (event.type === "checkout.session.completed") {
      if (obj.metadata?.user_id && obj.metadata?.plan) {
        await run(db, "UPDATE users SET plan=?, stripe_subscription_id=? WHERE id=?", obj.metadata.plan, obj.subscription, obj.metadata.user_id);
      }
    } else if (event.type === "customer.subscription.deleted") {
      await run(db, "UPDATE users SET plan='free' WHERE stripe_subscription_id=?", obj.id);
    } else if (event.type === "customer.subscription.updated") {
      if (["past_due", "unpaid", "canceled"].includes(obj.status)) {
        await run(db, "UPDATE users SET plan='free' WHERE stripe_subscription_id=?", obj.id);
      }
    } else if (event.type === "invoice.payment_failed") {
      console.warn("[stripe] invoice.payment_failed", obj.customer);
    }
  } catch (e) {
    console.error("[stripe] handler error:", e.message); // still acknowledge
  }
  return c.json({ received: true });
});

// ---------- Global API rate limit ----------
app.use("/api/*", async (c, next) => {
  const limited = await rateLimit(c, "api", 500, 15 * MIN);
  if (limited) return limited;
  await next();
});

// Widget endpoints are called from customers' sites.
const publicCors = cors({ origin: o => o || "*", allowMethods: ["GET", "POST", "OPTIONS"], maxAge: 86400 });
app.use("/api/chat", publicCors);
app.use("/api/chat/*", publicCors);
app.use("/api/websites", publicCors);
app.use("/api/websites/*", publicCors);

// ---------- Auth ----------
app.post("/api/auth/register", async c => {
  const limited = await rateLimit(c, "register", 10, 60 * MIN, "Too many accounts created from this IP. Try again later.");
  if (limited) return limited;
  const { name, email, password } = await readBody(c);
  if (!name || !email || !password) return c.json({ error: "name, email and password required" }, 400);
  if (!EMAIL_RE.test(email)) return c.json({ error: "Invalid email" }, 400);
  if (String(password).length < 8) return c.json({ error: "Password min 8 chars" }, 400);
  if (String(name).length > 80) return c.json({ error: "Name too long" }, 400);

  const db = c.env.DB;
  const lower = String(email).toLowerCase();
  if (await one(db, "SELECT id FROM users WHERE email = ?", lower)) return c.json({ error: "Email already registered" }, 409);

  const id = uuid();
  await run(db, "INSERT INTO users (id, email, password_hash, name, plan) VALUES (?, ?, ?, ?, ?)",
    id, lower, await hashPassword(String(password)), String(name).trim(), "free");
  const user = await one(db, "SELECT * FROM users WHERE id = ?", id);
  return c.json({ token: await signToken(c.env, user), user: { id, name: user.name, email: user.email, plan: "free" } }, 201);
});

app.post("/api/auth/login", async c => {
  const { email, password } = await readBody(c);
  if (!email || !password) return c.json({ error: "email and password required" }, 400);
  const user = await one(c.env.DB, "SELECT * FROM users WHERE email = ?", String(email).toLowerCase());
  if (!user || !(await verifyPassword(String(password), user.password_hash))) {
    // Only failed attempts count toward the limit, as before.
    const limited = await rateLimit(c, "login", 8, 15 * MIN, "Too many login attempts. Try again in 15 minutes.");
    if (limited) return limited;
    return c.json({ error: "Invalid credentials" }, 401);
  }
  return c.json({ token: await signToken(c.env, user), user: { id: user.id, name: user.name, email: user.email, plan: user.plan } });
});

app.post("/api/auth/logout-all", requireAuth, async c => {
  await run(c.env.DB, "UPDATE users SET token_version = token_version + 1 WHERE id = ?", c.get("user").id);
  return c.json({ ok: true });
});

app.get("/api/auth/me", requireAuth, c => {
  const u = c.get("user");
  return c.json({ id: u.id, name: u.name, email: u.email, plan: u.plan });
});

// ---------- Chat (public widget) ----------
app.post("/api/chat", async c => {
  const limited = await rateLimit(c, "chat", 30, MIN);
  if (limited) return limited;
  const { api_key, conversation_id, message, visitor_id, lead_name, lead_email, language } = await readBody(c);
  if (!api_key || !message) return c.json({ error: "api_key and message required" }, 400);
  if (typeof message !== "string" || message.length > MAX_MESSAGE_CHARS) {
    return c.json({ error: `message must be ≤ ${MAX_MESSAGE_CHARS} characters` }, 413);
  }

  const db = c.env.DB;
  const site = await one(db, "SELECT * FROM websites WHERE api_key = ?", api_key);
  if (!site) return c.json({ error: "Unknown api_key" }, 404);
  const owner = await one(db, "SELECT * FROM users WHERE id = ?", site.user_id);
  const month = currentMonth();
  const used = (await one(db, "SELECT sessions_count FROM usage WHERE user_id = ? AND month = ?", owner.id, month))?.sessions_count || 0;
  if (used >= planLimits(owner.plan).sessions) return c.json({ error: "Monthly chat limit reached. Owner must upgrade." }, 429);

  let conv = conversation_id
    ? await one(db, "SELECT * FROM conversations WHERE id = ? AND website_id = ?", conversation_id, site.id)
    : null;
  const isNew = !conv;
  if (!conv) {
    const cid = uuid();
    await run(db, "INSERT INTO conversations (id,website_id,visitor_id,lead_name,lead_email,language) VALUES (?,?,?,?,?,?)",
      cid, site.id, visitor_id || uuid(), lead_name || null, lead_email || null, language || "en");
    conv = await one(db, "SELECT * FROM conversations WHERE id = ?", cid);
    await run(db, "INSERT INTO usage (id,user_id,month,sessions_count) VALUES (?,?,?,1) ON CONFLICT(user_id,month) DO UPDATE SET sessions_count = sessions_count + 1",
      uuid(), owner.id, month);
  }

  if (isNew && lead_email && !(await one(db, "SELECT id FROM leads WHERE website_id = ? AND email = ?", site.id, lead_email))) {
    await run(db, "INSERT INTO leads (id,website_id,conversation_id,name,email) VALUES (?,?,?,?,?)",
      uuid(), site.id, conv.id, lead_name || null, lead_email);
  }

  const history = (await all(db, "SELECT role,content FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 20", conv.id)).reverse();

  let result;
  try {
    result = await chatWithAI(c.env, {
      websiteId: site.id, history, userMessage: message,
      language: conv.language || language || "en",
      widgetConfig: site.widget_config, visitorName: conv.lead_name,
    });
  } catch (e) {
    console.error("AI error:", e.message);
    return c.json({ error: "AI temporarily unavailable" }, 502);
  }

  const ts = nowSec();
  const insertMsg = db.prepare("INSERT INTO messages (id,conversation_id,role,content,created_at) VALUES (?,?,?,?,?)");
  await db.batch([
    insertMsg.bind(uuid(), conv.id, "user", message, ts),
    insertMsg.bind(uuid(), conv.id, "assistant", result.reply, ts + 1),
  ]);

  const score = scoreSentiment(await all(db, "SELECT role,content FROM messages WHERE conversation_id = ?", conv.id));
  const escalate = result.escalate || conv.human_takeover;
  await run(db, "UPDATE conversations SET sentiment_score=?, updated_at=?, human_takeover=?, status=? WHERE id=?",
    score, ts, escalate ? 1 : 0, escalate ? "escalated" : "open", conv.id);

  if (result.escalate) {
    await run(db, "INSERT INTO knowledge_gaps (id,website_id,conversation_id,question,suggested_content,created_at) VALUES (?,?,?,?,?,?)",
      uuid(), site.id, conv.id, message, result.suggestedContent || null, ts);
  }
  if (result.escalate && !conv.human_takeover) {
    c.executionCtx.waitUntil(notifyEscalation(c.env, {
      ownerEmail: owner.email, conversationId: conv.id, visitorName: conv.lead_name,
      lastMessage: message, websiteName: site.name, widgetConfig: site.widget_config,
    }).catch(() => {}));
  }

  return c.json({ conversation_id: conv.id, reply: result.reply, escalated: result.escalate, sentiment_score: score });
});

async function ownedConversation(c) {
  const db = c.env.DB;
  const conv = await one(db, "SELECT * FROM conversations WHERE id = ?", c.req.param("convId"));
  if (!conv) return { error: c.json({ error: "Not found" }, 404) };
  const site = await one(db, "SELECT id FROM websites WHERE id = ? AND user_id = ?", conv.website_id, c.get("user").id);
  if (!site) return { error: c.json({ error: "Forbidden" }, 403) };
  return { conv };
}

app.get("/api/chat/conversations/:convId/messages", requireAuth, async c => {
  const { conv, error } = await ownedConversation(c);
  if (error) return error;
  const messages = await all(c.env.DB, "SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC", conv.id);
  return c.json({ conversation: conv, messages });
});

app.post("/api/chat/conversations/:convId/reply", requireAuth, async c => {
  const { message } = await readBody(c);
  if (!message) return c.json({ error: "message required" }, 400);
  if (typeof message !== "string" || message.length > MAX_MESSAGE_CHARS) {
    return c.json({ error: `message must be ≤ ${MAX_MESSAGE_CHARS} characters` }, 413);
  }
  const { conv, error } = await ownedConversation(c);
  if (error) return error;
  await run(c.env.DB, "INSERT INTO messages (id,conversation_id,role,content) VALUES (?,?,?,?)", uuid(), conv.id, "assistant", message);
  await run(c.env.DB, "UPDATE conversations SET updated_at = ? WHERE id = ?", nowSec(), conv.id);
  return c.json({ ok: true });
});

// ---------- Websites ----------
app.get("/api/websites/public/:apiKey", async c => {
  const site = await one(c.env.DB, "SELECT id, name, widget_config FROM websites WHERE api_key = ?", c.req.param("apiKey"));
  if (!site) return c.json({ error: "Not found" }, 404);
  const cfg = parseConfig(site.widget_config);
  // Keep private server-side automations out of the public widget config.
  delete cfg.discountCode; delete cfg.slackWebhookUrl; delete cfg.discordWebhookUrl; delete cfg.emailNotifications;
  return c.json({ name: site.name, widget_config: cfg });
});

const withConfig = s => ({ ...s, widget_config: parseConfig(s.widget_config) });

app.get("/api/websites", requireAuth, async c => {
  const sites = await all(c.env.DB, "SELECT * FROM websites WHERE user_id = ? ORDER BY created_at DESC", c.get("user").id);
  return c.json(sites.map(withConfig));
});

app.post("/api/websites", requireAuth, async c => {
  const { name, domain } = await readBody(c);
  if (!name || !domain) return c.json({ error: "name and domain required" }, 400);
  if (String(name).length > 80 || String(domain).length > 200) return c.json({ error: "name or domain too long" }, 400);
  const user = c.get("user");
  const db = c.env.DB;
  const count = (await one(db, "SELECT COUNT(*) as c FROM websites WHERE user_id = ?", user.id)).c;
  const lim = planLimits(user.plan);
  if (count >= lim.websites) return c.json({ error: `Plan allows max ${lim.websites} website(s). Upgrade to add more.` }, 403);

  const id = uuid();
  const apiKey = "kl_" + uuid().replace(/-/g, "");
  const cfg = JSON.stringify({
    theme: "blue", botName: "AI Assistant", greeting: "Hi! How can I help you today?",
    discountCode: "", requireLead: true, tone: "friendly", languagePreference: "auto",
    slackWebhookUrl: "", discordWebhookUrl: "", emailNotifications: true,
  });
  await run(db, "INSERT INTO websites (id, user_id, name, domain, api_key, widget_config) VALUES (?,?,?,?,?,?)", id, user.id, name, domain, apiKey, cfg);
  return c.json(withConfig(await one(db, "SELECT * FROM websites WHERE id = ?", id)), 201);
});

app.put("/api/websites/:id", requireAuth, async c => {
  const db = c.env.DB;
  const site = await one(db, "SELECT * FROM websites WHERE id = ? AND user_id = ?", c.req.param("id"), c.get("user").id);
  if (!site) return c.json({ error: "Not found" }, 404);
  const body = await readBody(c);
  const cfg = body.widget_config ? JSON.stringify(body.widget_config) : site.widget_config;
  await run(db, "UPDATE websites SET name=?, domain=?, widget_config=? WHERE id=?", body.name || site.name, body.domain || site.domain, cfg, site.id);
  return c.json(withConfig(await one(db, "SELECT * FROM websites WHERE id = ?", site.id)));
});

app.delete("/api/websites/:id", requireAuth, async c => {
  const db = c.env.DB;
  const site = await one(db, "SELECT id FROM websites WHERE id = ? AND user_id = ?", c.req.param("id"), c.get("user").id);
  if (!site) return c.json({ error: "Not found" }, 404);
  const chunkIds = (await all(db, "SELECT id FROM knowledge_chunks WHERE website_id = ?", site.id)).map(r => r.id);
  await run(db, "DELETE FROM websites WHERE id = ?", site.id);
  if (chunkIds.length) c.executionCtx.waitUntil(deleteVectors(c.env, chunkIds).catch(() => {}));
  return c.json({ ok: true });
});

// ---------- Training ----------
function trainingError(c, error, fallbackStatus = 500) {
  const message = error?.message || "Training failed";
  if (error?.code === "insufficient_quota" || error?.type === "insufficient_quota" || /exceeded your current quota/i.test(message)) {
    return c.json({ error: "AI training is paused because today's free AI allowance is used up. Try again tomorrow." }, 503);
  }
  return c.json({ error: message }, fallbackStatus);
}

async function scrapeUrl(rawUrl) {
  let url = assertSafeUrl(rawUrl).toString();
  let res;
  for (let hop = 0; hop <= 3; hop++) {
    res = await fetch(url, {
      redirect: "manual",
      headers: { "User-Agent": "Klemly-Bot/1.0 (+https://klemly.com/bot)" },
      signal: AbortSignal.timeout(15000),
    });
    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      if (hop === 3) throw new Error("Too many redirects");
      url = assertSafeUrl(new URL(location, url).toString()).toString(); // re-check every hop
      continue;
    }
    break;
  }
  if (!res.ok) throw new Error(`Could not fetch URL (${res.status})`);
  if (Number(res.headers.get("content-length") || 0) > MAX_FILE_BYTES) throw new Error("Page is larger than 5MB");

  // Collect visible body text, skipping the same elements as before.
  const parts = [];
  let skip = 0;
  let inBody = false;
  const rewritten = new HTMLRewriter()
    .on("body", { element() { inBody = true; } })
    .on("script,style,nav,footer,header,noscript,iframe", {
      element(el) { skip++; el.onEndTag(() => { skip--; }); },
    })
    .onDocument({ text(t) { if (inBody && skip === 0) parts.push(t.text); } })
    .transform(res);
  await rewritten.arrayBuffer();
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

app.use("/api/training/*", requireAuth, async (c, next) => {
  const limited = await rateLimit(c, "training", 60, 60 * MIN, "Training rate limit hit. Try again in an hour.");
  if (limited) return limited;
  await next();
});

async function ownSite(c) {
  return one(c.env.DB, "SELECT * FROM websites WHERE id = ? AND user_id = ?", c.req.param("websiteId"), c.get("user").id);
}
const siteNotFound = c => c.json({ error: "Website not found" }, 404);

app.get("/api/training/:websiteId/sources", async c => {
  const site = await ownSite(c); if (!site) return siteNotFound(c);
  return c.json(await all(c.env.DB,
    `SELECT source_type, source_name, source_url, COUNT(*) as chunks, MIN(created_at) as added_at
     FROM knowledge_chunks WHERE website_id = ?
     GROUP BY source_type, source_name, source_url
     ORDER BY added_at DESC`, site.id));
});

app.post("/api/training/:websiteId/pdf", async c => {
  const site = await ownSite(c); if (!site) return siteNotFound(c);
  let form;
  try { form = await c.req.formData(); } catch { return c.json({ error: "No file uploaded" }, 400); }
  const file = form.get("file");
  if (!file || typeof file === "string") return c.json({ error: "No file uploaded" }, 400);
  if (file.size > MAX_FILE_BYTES) return c.json({ error: `PDF must be ${MAX_FILE_BYTES / 1024 / 1024}MB or smaller` }, 413);
  try {
    const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
    const { text } = await extractText(pdf, { mergePages: true });
    const chunks = chunkText(text);
    if (!chunks.length) return c.json({ error: "No text found in PDF" }, 400);
    await ingest(c.env, site.id, chunks, "pdf", file.name || "document.pdf");
    return c.json({ ok: true, chunks: chunks.length });
  } catch (e) { return trainingError(c, e); }
});

app.post("/api/training/:websiteId/url", async c => {
  const site = await ownSite(c); if (!site) return siteNotFound(c);
  const { url } = await readBody(c);
  if (!url) return c.json({ error: "url required" }, 400);
  try {
    const chunks = chunkText(await scrapeUrl(url));
    if (!chunks.length) return c.json({ error: "No content found at URL" }, 400);
    await ingest(c.env, site.id, chunks, "url", url, url);
    return c.json({ ok: true, chunks: chunks.length });
  } catch (e) {
    const status = /Disallowed|Invalid URL|Could not fetch|redirects|larger than/i.test(e.message) ? 400 : 500;
    return trainingError(c, e, status);
  }
});

app.post("/api/training/:websiteId/text", async c => {
  const site = await ownSite(c); if (!site) return siteNotFound(c);
  const { text, name } = await readBody(c);
  if (!text) return c.json({ error: "text required" }, 400);
  if (String(text).length > 1_000_000) return c.json({ error: "text > 1MB; split it up" }, 413);
  try {
    const chunks = chunkText(String(text));
    if (!chunks.length) return c.json({ error: "No training-sized text chunks found" }, 400);
    await ingest(c.env, site.id, chunks, "text", name || "Manual entry");
    return c.json({ ok: true, chunks: chunks.length });
  } catch (e) { return trainingError(c, e); }
});

app.delete("/api/training/:websiteId/source", async c => {
  const site = await ownSite(c); if (!site) return siteNotFound(c);
  const body = await readBody(c);
  const sourceName = body.source_name || c.req.query("source_name");
  if (!sourceName) return c.json({ error: "source_name required" }, 400);
  const db = c.env.DB;
  const ids = (await all(db, "SELECT id FROM knowledge_chunks WHERE website_id = ? AND source_name = ?", site.id, sourceName)).map(r => r.id);
  await run(db, "DELETE FROM knowledge_chunks WHERE website_id = ? AND source_name = ?", site.id, sourceName);
  if (ids.length) await deleteVectors(c.env, ids);
  return c.json({ ok: true });
});

// ---------- Conversations ----------
app.use("/api/conversations", requireAuth);
app.use("/api/conversations/*", requireAuth);

app.get("/api/conversations", async c => {
  const db = c.env.DB;
  const siteIds = await userSiteIds(db, c.get("user").id);
  if (!siteIds.length) return c.json([]);
  const { search, status, websiteId, page = "1" } = c.req.query();
  const per = 30;
  const off = (Math.max(parseInt(page, 10) || 1, 1) - 1) * per;
  let sql = `SELECT c.*, w.name as website_name FROM conversations c JOIN websites w ON w.id = c.website_id WHERE c.website_id IN (${placeholders(siteIds)})`;
  const args = [...siteIds];
  if (websiteId) { sql += " AND c.website_id = ?"; args.push(websiteId); }
  if (status) { sql += " AND c.status = ?"; args.push(status); }
  if (search) {
    sql += " AND (c.lead_email LIKE ? OR c.lead_name LIKE ? OR c.id IN (SELECT DISTINCT conversation_id FROM messages WHERE content LIKE ?))";
    const q = `%${search}%`; args.push(q, q, q);
  }
  sql += ` ORDER BY c.updated_at DESC LIMIT ${per} OFFSET ${off}`;
  return c.json(await all(db, sql, ...args));
});

app.get("/api/conversations/stats", async c => {
  const db = c.env.DB;
  const user = c.get("user");
  const siteIds = await userSiteIds(db, user.id);
  if (!siteIds.length) return c.json({ total: 0, escalated: 0, avgSentiment: 50, leads: 0, sessions_this_month: 0 });
  const ph = placeholders(siteIds);
  const row = await one(db, `SELECT COUNT(*) as total, SUM(CASE WHEN status='escalated' THEN 1 ELSE 0 END) as escalated, COALESCE(AVG(sentiment_score),50) as avgSentiment FROM conversations WHERE website_id IN (${ph})`, ...siteIds);
  const leads = (await one(db, `SELECT COUNT(*) as c FROM leads WHERE website_id IN (${ph})`, ...siteIds)).c;
  const sess = (await one(db, "SELECT sessions_count FROM usage WHERE user_id=? AND month=?", user.id, currentMonth()))?.sessions_count || 0;
  return c.json({ ...row, leads, sessions_this_month: sess });
});

app.delete("/api/conversations/:id", async c => {
  const db = c.env.DB;
  const row = await one(db, "SELECT c.id FROM conversations c JOIN websites w ON w.id=c.website_id WHERE c.id=? AND w.user_id=?", c.req.param("id"), c.get("user").id);
  if (!row) return c.json({ error: "Not found" }, 404);
  await run(db, "DELETE FROM conversations WHERE id = ?", row.id);
  return c.json({ ok: true });
});

// ---------- Leads ----------
app.get("/api/leads", requireAuth, async c => {
  const db = c.env.DB;
  const siteIds = await userSiteIds(db, c.get("user").id);
  if (!siteIds.length) return c.json([]);
  return c.json(await all(db, `SELECT l.*, w.name as website_name FROM leads l JOIN websites w ON w.id = l.website_id WHERE l.website_id IN (${placeholders(siteIds)}) ORDER BY l.captured_at DESC`, ...siteIds));
});

app.get("/api/leads/export.csv", requireAuth, async c => {
  const db = c.env.DB;
  const siteIds = await userSiteIds(db, c.get("user").id);
  const headers = { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="leads-${Date.now()}.csv"` };
  if (!siteIds.length) return c.body("name,email,website,date\n", 200, headers);
  const rows = await all(db, `SELECT l.name, l.email, w.name as website_name, l.captured_at FROM leads l JOIN websites w ON w.id=l.website_id WHERE l.website_id IN (${placeholders(siteIds)}) ORDER BY l.captured_at DESC`, ...siteIds);
  const esc = s => `"${(s || "").toString().replace(/"/g, '""')}"`;
  const csv = ["name,email,website,date", ...rows.map(l => [esc(l.name), esc(l.email), esc(l.website_name), new Date(l.captured_at * 1000).toISOString()].join(","))].join("\n");
  return c.body(csv, 200, headers);
});

// ---------- Insights ----------
app.use("/api/insights/*", requireAuth);

app.get("/api/insights/usage", async c => {
  const user = c.get("user");
  const month = currentMonth();
  const used = (await one(c.env.DB, "SELECT sessions_count FROM usage WHERE user_id = ? AND month = ?", user.id, month))?.sessions_count || 0;
  const limit = planLimits(user.plan).sessions;
  const now = new Date();
  const day = now.getUTCDate();
  const days = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate();
  const projected = day > 0 ? Math.ceil((used / day) * days) : used;
  return c.json({
    month, used, limit,
    remaining: Math.max(limit - used, 0),
    percent: limit ? Math.min(Math.round((used / limit) * 100), 100) : 0,
    projected,
    projected_percent: limit ? Math.min(Math.round((projected / limit) * 100), 100) : 0,
    days_remaining: Math.max(days - day, 0),
  });
});

app.get("/api/insights/knowledge-gaps", async c => {
  const db = c.env.DB;
  const siteIds = await userSiteIds(db, c.get("user").id);
  if (!siteIds.length) return c.json([]);
  const status = c.req.query("status") || "open";
  const limit = Math.min(Math.max(parseInt(c.req.query("limit") || "30", 10) || 30, 1), 100);
  return c.json(await all(db, `
    SELECT g.*, w.name AS website_name FROM knowledge_gaps g
    JOIN websites w ON w.id = g.website_id
    WHERE g.website_id IN (${placeholders(siteIds)}) AND g.status = ?
    ORDER BY g.created_at DESC LIMIT ?`, ...siteIds, status, limit));
});

app.patch("/api/insights/knowledge-gaps/:id", async c => {
  const { status } = await readBody(c);
  if (!["open", "resolved"].includes(status)) return c.json({ error: "status must be open or resolved" }, 400);
  const db = c.env.DB;
  const row = await one(db, "SELECT g.id FROM knowledge_gaps g JOIN websites w ON w.id = g.website_id WHERE g.id = ? AND w.user_id = ?", c.req.param("id"), c.get("user").id);
  if (!row) return c.json({ error: "Not found" }, 404);
  await run(db, "UPDATE knowledge_gaps SET status = ?, resolved_at = ? WHERE id = ?", status, status === "resolved" ? nowSec() : null, row.id);
  return c.json({ ok: true });
});

// ---------- Stripe checkout and portal ----------
app.post("/api/stripe/checkout", requireAuth, async c => {
  const plans = { pro: c.env.STRIPE_PRICE_PRO, business: c.env.STRIPE_PRICE_BUSINESS };
  const { plan } = await readBody(c);
  if (!(plan in plans)) return c.json({ error: "Invalid plan" }, 400);
  if (!plans[plan]) return c.json({ error: `STRIPE_PRICE_${plan.toUpperCase()} not set` }, 500);

  const stripe = stripeClient(c.env);
  const user = c.get("user");
  let customerId = user.stripe_customer_id;
  if (!customerId) {
    customerId = (await stripe.customers.create({ email: user.email, name: user.name })).id;
    await run(c.env.DB, "UPDATE users SET stripe_customer_id=? WHERE id=?", customerId, user.id);
  }
  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    mode: "subscription",
    line_items: [{ price: plans[plan], quantity: 1 }],
    success_url: `${c.env.BASE_URL}/dashboard?upgraded=1`,
    cancel_url: `${c.env.BASE_URL}/dashboard?canceled=1`,
    metadata: { user_id: user.id, plan },
  });
  return c.json({ url: session.url });
});

app.post("/api/stripe/portal", requireAuth, async c => {
  const user = c.get("user");
  if (!user.stripe_customer_id) return c.json({ error: "No active subscription" }, 400);
  const portal = await stripeClient(c.env).billingPortal.sessions.create({
    customer: user.stripe_customer_id,
    return_url: `${c.env.BASE_URL}/dashboard`,
  });
  return c.json({ url: portal.url });
});

// ---------- Dashboard single-page app ----------
// Real files (app.js, app.css) are served as-is; any other /dashboard path gets the app shell.
const dashboard = async c => {
  if (c.req.path !== "/dashboard") {
    const asset = await c.env.ASSETS.fetch(c.req.raw);
    if (asset.status !== 404) return asset;
  }
  return c.env.ASSETS.fetch(new Request(new URL("/dashboard/", c.req.url)));
};
app.get("/dashboard", dashboard);
app.get("/dashboard/*", dashboard);

// Everything else is a static file (landing pages, widget), or a 404.
app.notFound(c => (c.req.path.startsWith("/api/") ? c.json({ error: "Not found" }, 404) : c.env.ASSETS.fetch(c.req.raw)));

export default app;
