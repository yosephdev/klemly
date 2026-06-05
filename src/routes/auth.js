const router = require("express").Router();
const bcrypt = require("bcryptjs");
const { v4: uuid } = require("uuid");
const rateLimit = require("express-rate-limit");
const { getDb } = require("../db");
const { signToken, requireAuth } = require("../middleware/auth");

// Per-route limits — login is the credential-stuffing vector.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 8,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-7", legacyHeaders: false,
  message: { error: "Too many login attempts. Try again in 15 minutes." },
});
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, max: 10,
  standardHeaders: "draft-7", legacyHeaders: false,
  message: { error: "Too many accounts created from this IP. Try again later." },
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post("/register", registerLimiter, async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: "name, email and password required" });
  if (!EMAIL_RE.test(email))         return res.status(400).json({ error: "Invalid email" });
  if (password.length < 8)           return res.status(400).json({ error: "Password min 8 chars" });
  if (name.length > 80)              return res.status(400).json({ error: "Name too long" });

  const db = getDb();
  if (db.prepare("SELECT id FROM users WHERE email = ?").get(email.toLowerCase())) {
    return res.status(409).json({ error: "Email already registered" });
  }

  const id   = uuid();
  const hash = await bcrypt.hash(password, 12);
  db.prepare("INSERT INTO users (id, email, password_hash, name, plan) VALUES (?, ?, ?, ?, ?)")
    .run(id, email.toLowerCase(), hash, name.trim(), "free");

  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
  res.status(201).json({
    token: signToken(user),
    user: { id, name: user.name, email: user.email, plan: "free" },
  });
});

router.post("/login", loginLimiter, async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: "email and password required" });

  const db   = getDb();
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(String(email).toLowerCase());
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  res.json({
    token: signToken(user),
    user: { id: user.id, name: user.name, email: user.email, plan: user.plan },
  });
});

// Force-logout-everywhere: bumps token_version, invalidating every existing JWT for this user.
router.post("/logout-all", requireAuth, (req, res) => {
  const db = getDb();
  db.prepare("UPDATE users SET token_version = token_version + 1 WHERE id = ?").run(req.user.id);
  res.json({ ok: true });
});

router.get("/me", requireAuth, (req, res) => {
  const u = req.user;
  res.json({ id: u.id, name: u.name, email: u.email, plan: u.plan });
});

module.exports = router;
