const nodemailer = require("nodemailer");
const axios      = require("axios");

let transporter;
function getTransporter() {
  if (!transporter && process.env.SMTP_HOST) {
    transporter = nodemailer.createTransport({
      host:   process.env.SMTP_HOST,
      port:   parseInt(process.env.SMTP_PORT || "587"),
      secure: false,
      auth:   { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
}

// HTML-escape values before interpolating into emails (XSS in escalation emails was a bug).
function escapeHtml(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function notifyEscalation({ ownerEmail, conversationId, visitorName, lastMessage, websiteName, baseUrl }) {
  const link = `${baseUrl}/dashboard#conversations/${conversationId}`;
  const safeName    = escapeHtml(websiteName);
  const safeVisitor = escapeHtml(visitorName || "Anonymous");
  const safeMsg     = escapeHtml(lastMessage);
  const safeLink    = escapeHtml(link);

  if (getTransporter()) {
    try {
      await getTransporter().sendMail({
        from:    process.env.SMTP_FROM,
        to:      ownerEmail,
        subject: `[Klemly] Human help needed – ${websiteName}`,
        html: `<h2 style="color:#2563eb">Customer needs human support</h2>
               <p><b>Website:</b> ${safeName}</p>
               <p><b>Visitor:</b> ${safeVisitor}</p>
               <p><b>Last message:</b> ${safeMsg}</p>
               <p><a href="${safeLink}" style="background:#2563eb;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none">View conversation →</a></p>`,
      });
    } catch (e) { console.error("Email notify error:", e.message); }
  }

  if (process.env.SLACK_WEBHOOK_URL) {
    try {
      // Slack accepts plain text; no HTML to escape.
      await axios.post(process.env.SLACK_WEBHOOK_URL, {
        text: `🆘 *Human support needed* on *${websiteName}*\n*Visitor:* ${visitorName || "Anonymous"}\n*Last message:* ${lastMessage}\n<${link}|View conversation>`,
      }, { timeout: 8000 });
    } catch (e) { console.error("Slack notify error:", e.message); }
  }
}

module.exports = { notifyEscalation };
