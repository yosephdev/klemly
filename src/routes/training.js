const router = require("express").Router();
const { v4: uuid } = require("uuid");
const multer  = require("multer");
const pdf     = require("pdf-parse");
const axios   = require("axios");
const cheerio = require("cheerio");
const rateLimit = require("express-rate-limit");
const { getDb } = require("../db");
const { requireAuth } = require("../middleware/auth");
const { embed, chunkText, embedBatch } = require("../services/embeddings");
const { assertSafeUrl } = require("../utils/ssrfGuard");

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_FILE_BYTES } });

const limiter = rateLimit({
  windowMs: 60 * 60 * 1000, max: 60,
  standardHeaders: "draft-7", legacyHeaders: false,
  message: { error: "Training rate limit hit. Try again in an hour." },
});

function trainingErrorResponse(res, error, fallbackStatus = 500) {
  const message = error?.message || "Training failed";
  const code = error?.code || error?.error?.code;
  const type = error?.type || error?.error?.type;
  if (code === "insufficient_quota" || type === "insufficient_quota" || /exceeded your current quota/i.test(message)) {
    return res.status(503).json({
      error: "AI training is temporarily unavailable because the OpenAI quota or billing limit was reached.",
    });
  }
  return res.status(fallbackStatus).json({ error: message });
}

async function scrapeUrl(rawUrl) {
  // SSRF: validate scheme + reject private IPs *before* any HTTP call.
  await assertSafeUrl(rawUrl);

  const res = await axios.get(rawUrl, {
    timeout: 15000,
    maxRedirects: 3,
    maxContentLength: 5 * 1024 * 1024,
    headers: { "User-Agent": "Klemly-Bot/1.0 (+https://klemly.com/bot)" },
    // Re-validate every redirect target (axios doesn't expose hop callbacks; we do it
    // here defensively. For absolute safety, agent-level interception is preferred.)
    beforeRedirect: async (opts) => {
      const next = `${opts.protocol}//${opts.hostname}${opts.path}`;
      await assertSafeUrl(next);
    },
  });
  const $ = cheerio.load(res.data);
  $("script,style,nav,footer,header,noscript,iframe").remove();
  return $("body").text().replace(/\s+/g, " ").trim();
}

async function ingest(db, websiteId, chunks, type, name, url) {
  // Batched embeddings: 20 chunks per OpenAI call (the API supports arrays).
  const embeddings = await embedBatch(chunks);
  const stmt = db.prepare(
    "INSERT INTO knowledge_chunks (id,website_id,source_type,source_url,source_name,content,embedding,token_count) VALUES (?,?,?,?,?,?,?,?)"
  );
  const tx = db.transaction(() => {
    for (let i = 0; i < chunks.length; i++) {
      stmt.run(uuid(), websiteId, type, url || null, name, chunks[i], JSON.stringify(embeddings[i]), Math.round(chunks[i].length / 4));
    }
  });
  tx();
}

router.use(requireAuth);
router.use(limiter);

function ownSite(req, res) {
  const site = getDb().prepare("SELECT * FROM websites WHERE id = ? AND user_id = ?").get(req.params.websiteId, req.user.id);
  if (!site) { res.status(404).json({ error: "Website not found" }); return null; }
  return site;
}

router.get("/:websiteId/sources", (req, res) => {
  if (!ownSite(req, res)) return;
  const rows = getDb().prepare(
    `SELECT source_type, source_name, source_url, COUNT(*) as chunks, MIN(created_at) as added_at
     FROM knowledge_chunks WHERE website_id = ?
     GROUP BY source_type, source_name, source_url
     ORDER BY added_at DESC`
  ).all(req.params.websiteId);
  res.json(rows);
});

router.post("/:websiteId/pdf", upload.single("file"), async (req, res) => {
  const site = ownSite(req, res); if (!site) return;
  if (!req.file) return res.status(400).json({ error: "No file uploaded" });
  try {
    const data = await pdf(req.file.buffer);
    const chunks = chunkText(data.text);
    if (!chunks.length) return res.status(400).json({ error: "No text found in PDF" });
    await ingest(getDb(), site.id, chunks, "pdf", req.file.originalname);
    res.json({ ok: true, chunks: chunks.length });
  } catch (e) { trainingErrorResponse(res, e); }
});

router.post("/:websiteId/url", async (req, res) => {
  const site = ownSite(req, res); if (!site) return;
  const { url } = req.body || {};
  if (!url) return res.status(400).json({ error: "url required" });
  try {
    const text = await scrapeUrl(url);
    const chunks = chunkText(text);
    if (!chunks.length) return res.status(400).json({ error: "No content found at URL" });
    await ingest(getDb(), site.id, chunks, "url", url, url);
    res.json({ ok: true, chunks: chunks.length });
  } catch (e) {
    // SSRF guard errors return 400; other errors keep their status meaning.
    const status = /Disallowed|Invalid URL|DNS|private\/reserved/i.test(e.message) ? 400 : 500;
    trainingErrorResponse(res, e, status);
  }
});

router.post("/:websiteId/text", async (req, res) => {
  const site = ownSite(req, res); if (!site) return;
  const { text, name } = req.body || {};
  if (!text) return res.status(400).json({ error: "text required" });
  if (text.length > 1_000_000) return res.status(413).json({ error: "text > 1MB; split it up" });
  try {
    const chunks = chunkText(text);
    if (!chunks.length) return res.status(400).json({ error: "No training-sized text chunks found" });
    await ingest(getDb(), site.id, chunks, "text", name || "Manual entry");
    res.json({ ok: true, chunks: chunks.length });
  } catch (e) {
    trainingErrorResponse(res, e);
  }
});

router.delete("/:websiteId/source", (req, res) => {
  const site = ownSite(req, res); if (!site) return;
  const sourceName = (req.body && req.body.source_name) || req.query.source_name;
  if (!sourceName) return res.status(400).json({ error: "source_name required" });
  getDb().prepare("DELETE FROM knowledge_chunks WHERE website_id = ? AND source_name = ?").run(site.id, sourceName);
  res.json({ ok: true });
});

router.use((err, req, res, next) => {
  if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({ error: `PDF must be ${Math.round(MAX_FILE_BYTES / 1024 / 1024)}MB or smaller` });
  }
  next(err);
});

module.exports = router;
