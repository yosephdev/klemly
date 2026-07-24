require("dotenv").config();
const express  = require("express");
const cors     = require("cors");
const helmet   = require("helmet");
const path     = require("path");
const rateLimit = require("express-rate-limit");

const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");

// ---- Boot-time safety checks ----
if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is not set. Refusing to start.");
  process.exit(1);
}
if (process.env.NODE_ENV === "production" && !process.env.OPENAI_API_KEY) {
  console.warn("OPENAI_API_KEY not set - chat and training will fail at runtime.");
}

// ---- Helmet ----
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      "default-src": ["'self'"],
      "script-src":  ["'self'", "'unsafe-inline'"],
      "style-src":   ["'self'", "'unsafe-inline'"],
      "img-src":     ["'self'", "data:", "https://validatehunt.com"],
      "connect-src": ["'self'"],
      "frame-ancestors": ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

// ---- CORS ----
// API uses Authorization: Bearer tokens, so CSRF is not the threat model.
// We still gate cross-origin access narrowly: only widget endpoints need it.
const publicCors = cors({ origin: true, methods: ["GET", "POST", "OPTIONS"], maxAge: 86400 });

// ---- Stripe webhook FIRST, BEFORE express.json() ----
app.use("/api/stripe/webhook", require("./src/routes/stripeWebhook"));

// ---- Body parsers (tightened limits) ----
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

// ---- Global API rate limit (per-route limits added inside each router) ----
app.use("/api/", rateLimit({
  windowMs: 15 * 60 * 1000, max: 500,
  standardHeaders: "draft-7", legacyHeaders: false,
}));

// ---- Routes ----
// Cross-origin (called by the embedded widget on third-party sites):
app.use("/api/chat",     publicCors, require("./src/routes/chat"));
app.use("/api/websites", publicCors, require("./src/routes/websites"));

// Bearer-token-authed (CSRF not in scope):
app.use("/api/auth",          require("./src/routes/auth"));
app.use("/api/training",      require("./src/routes/training"));
app.use("/api/conversations", require("./src/routes/conversations"));
app.use("/api/leads",         require("./src/routes/leads"));
app.use("/api/insights",      require("./src/routes/insights"));
app.use("/api/stripe",        require("./src/routes/stripe"));

app.get("/health", (req, res) => res.json({ ok: true, version: "1.0.0", brand: "Klemly" }));

// Widget assets - wide-open CORS so any embedding site can fetch klemly.js.
app.use("/widget", publicCors, express.static(path.join(__dirname, "widget"), {
  setHeaders: r => r.setHeader("Access-Control-Allow-Origin", "*"),
}));
app.get("/about",   (req, res) => res.sendFile(path.join(__dirname, "landing", "about.html")));
app.get("/docs",    (req, res) => res.sendFile(path.join(__dirname, "landing", "docs.html")));
app.get("/privacy", (req, res) => res.sendFile(path.join(__dirname, "landing", "privacy.html")));
app.get("/terms",   (req, res) => res.sendFile(path.join(__dirname, "landing", "terms.html")));
app.use(express.static(path.join(__dirname, "landing")));
app.use("/dashboard", express.static(path.join(__dirname, "public"), { redirect: false }));
app.get(["/dashboard", "/dashboard/*"], (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => console.log(`Klemly listening on http://localhost:${PORT}`));
}

module.exports = app;
