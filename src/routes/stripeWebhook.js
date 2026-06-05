// Stripe webhook handler — MOUNTED SEPARATELY in server.js BEFORE express.json()
// because signature verification requires the raw request body, not a parsed object.
const router = require("express").Router();
const express = require("express");
const { getDb } = require("../db");

if (!process.env.STRIPE_SECRET_KEY) {
  console.warn("[stripe] STRIPE_SECRET_KEY missing — webhooks will fail.");
}
if (!process.env.STRIPE_WEBHOOK_SECRET) {
  console.warn("[stripe] STRIPE_WEBHOOK_SECRET missing — webhook signatures cannot be verified.");
}

const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY || "sk_test_unset_will_fail_at_runtime");

router.post("/", express.raw({ type: "application/json" }), (req, res) => {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return res.status(500).send("Webhook secret not configured");

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, req.headers["stripe-signature"], secret);
  } catch (e) {
    return res.status(400).send(`Webhook Error: ${e.message}`);
  }

  const db = getDb();
  try {
    if (event.type === "checkout.session.completed") {
      const s = event.data.object;
      if (s.metadata && s.metadata.user_id && s.metadata.plan) {
        db.prepare("UPDATE users SET plan=?, stripe_subscription_id=? WHERE id=?")
          .run(s.metadata.plan, s.subscription, s.metadata.user_id);
      }
    } else if (event.type === "customer.subscription.deleted") {
      db.prepare("UPDATE users SET plan='free' WHERE stripe_subscription_id=?")
        .run(event.data.object.id);
    } else if (event.type === "customer.subscription.updated") {
      const sub = event.data.object;
      if (["past_due", "unpaid", "canceled"].includes(sub.status)) {
        db.prepare("UPDATE users SET plan='free' WHERE stripe_subscription_id=?").run(sub.id);
      }
    } else if (event.type === "invoice.payment_failed") {
      // Optional: notify the user. For now we just log.
      console.warn("[stripe] invoice.payment_failed", event.data.object.customer);
    }
  } catch (e) {
    console.error("[stripe] handler error:", e.message);
    // Still return 200 to acknowledge receipt; Stripe will not retry forever for app bugs.
  }
  res.json({ received: true });
});

module.exports = router;
