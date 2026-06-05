const jwt = require("jsonwebtoken");
const { getDb } = require("../db");

function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "No token provided" });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = getDb().prepare("SELECT * FROM users WHERE id = ?").get(payload.sub);
    if (!user) return res.status(401).json({ error: "User not found" });
    // Honor token_version so a forced logout / password reset can invalidate old JWTs.
    if (typeof payload.tv === "number" && payload.tv !== user.token_version) {
      return res.status(401).json({ error: "Token revoked" });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
}

// Plan limits. Seats removed (item #16 in audit) — we don't enforce multi-seat anywhere,
// so it was misleading to advertise it.
const PLAN_LIMITS = {
  free:     { sessions: 100,   websites: 1  },
  pro:      { sessions: 2000,  websites: 3  },
  business: { sessions: 10000, websites: 10 },
};

function planLimits(plan) {
  return PLAN_LIMITS[plan] || PLAN_LIMITS.free;
}

function signToken(user) {
  return jwt.sign({ sub: user.id, tv: user.token_version || 0 }, process.env.JWT_SECRET, { expiresIn: "30d" });
}

module.exports = { requireAuth, planLimits, signToken, PLAN_LIMITS };
