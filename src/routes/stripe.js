// Stripe checkout + billing portal. The /webhook route is split into stripeWebhook.js
// because it needs the raw body, not the JSON-parsed body. See server.js for mount order.
const router = require("express").Router();
const { getDb } = require("../db");
const { requireAuth } = require("../middleware/auth");

if (!process.env.STRIPE_SECRET_KEY) {
  console.warn("[stripe] STRIPE_SECRET_KEY missing — /checkout and /portal will fail.");
}
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY || "sk_test_unset_will_fail_at_runtime");

const PLANS = {
  pro:      { price: process.env.STRIPE_PRICE_PRO,      name: "Pro" },
  business: { price: process.env.STRIPE_PRICE_BUSINESS, name: "Business" },
};

router.post("/checkout", requireAuth, async (req, res) => {
  const { plan } = req.body || {};
  if (!PLANS[plan]) return res.status(400).json({ error: "Invalid plan" });
  if (!PLANS[plan].price) return res.status(500).json({ error: `STRIPE_PRICE_${plan.toUpperCase()} not set` });

  const db   = getDb();
  const user = req.user;
  let customerId = user.stripe_customer_id;
  if (!customerId) {
    const c = await stripe.customers.create({ email: user.email, name: user.name });
    customerId = c.id;
    db.prepare("UPDATE users SET stripe_customer_id=? WHERE id=?").run(customerId, user.id);
  }

  const base = process.env.BASE_URL || "http://localhost:3000";
  const session = await stripe.checkout.sessions.create({
    customer:    customerId,
    mode:        "subscription",
    line_items:  [{ price: PLANS[plan].price, quantity: 1 }],
    success_url: `${base}/dashboard?upgraded=1`,
    cancel_url:  `${base}/dashboard?canceled=1`,
    metadata:    { user_id: user.id, plan },
  });
  res.json({ url: session.url });
});

router.post("/portal", requireAuth, async (req, res) => {
  if (!req.user.stripe_customer_id) return res.status(400).json({ error: "No active subscription" });
  const portal = await stripe.billingPortal.sessions.create({
    customer:   req.user.stripe_customer_id,
    return_url: `${process.env.BASE_URL || "http://localhost:3000"}/dashboard`,
  });
  res.json({ url: portal.url });
});

module.exports = router;
