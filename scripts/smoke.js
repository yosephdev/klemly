// Standalone smoke test: boots the app, hits public endpoints, prints PASS/FAIL.
// Run with: JWT_SECRET=test OPENAI_API_KEY=test node scripts/smoke.js
process.env.JWT_SECRET    = process.env.JWT_SECRET    || "smoke-test-secret-min-32-chars-xxxxxxxxxxxxxxxx";
process.env.OPENAI_API_KEY = process.env.OPENAI_API_KEY || "sk-fake-for-smoke-test";
process.env.NODE_ENV       = process.env.NODE_ENV      || "test";
process.env.DB_PATH        = ":memory:";

const app = require("../server");
const http = require("http");

function req(server, method, path, body, token) {
  return new Promise((resolve, reject) => {
    const port = server.address().port;
    const data = body ? JSON.stringify(body) : null;
    const headers = { "Accept": "application/json" };
    if (data) { headers["Content-Type"] = "application/json"; headers["Content-Length"] = Buffer.byteLength(data); }
    if (token) headers["Authorization"] = "Bearer " + token;
    const r = http.request({ hostname: "127.0.0.1", port, path, method, headers }, res => {
      let buf = "";
      res.on("data", c => buf += c);
      res.on("end", () => {
        let json = null; try { json = JSON.parse(buf); } catch {}
        resolve({ status: res.statusCode, json, raw: buf });
      });
    });
    r.on("error", reject);
    if (data) r.write(data);
    r.end();
  });
}

(async () => {
  const server = app.listen(0);
  const results = [];
  function check(name, ok, detail) {
    results.push({ name, ok, detail });
    console.log((ok ? "✅" : "❌") + "  " + name + (detail ? " — " + detail : ""));
  }

  try {
    let r = await req(server, "GET", "/health");
    check("GET /health 200 + brand=Klemly", r.status === 200 && r.json && r.json.brand === "Klemly", JSON.stringify(r.json));

    // CSP header present
    r = await req(server, "GET", "/health");
    // headers come via raw response but we didn't capture; redo with response object
    await new Promise(resolve => {
      http.get(`http://127.0.0.1:${server.address().port}/health`, res => {
        const csp = res.headers["content-security-policy"];
        check("CSP header set on /health", !!csp && csp.includes("default-src 'self'"), csp ? csp.slice(0, 80) + "…" : "missing");
        res.resume(); resolve();
      });
    });

    r = await req(server, "POST", "/api/auth/register", { name: "Smoke", email: "smoke@klemly.test", password: "longenoughpw" });
    check("POST /api/auth/register 201 + token", r.status === 201 && !!r.json.token, "status=" + r.status);
    const token = r.json && r.json.token;

    r = await req(server, "GET", "/api/auth/me", null, token);
    check("GET /api/auth/me 200", r.status === 200 && r.json.email === "smoke@klemly.test");

    r = await req(server, "POST", "/api/auth/login", { email: "wrong@klemly.test", password: "x" });
    check("POST /api/auth/login bad creds → 401", r.status === 401);

    r = await req(server, "POST", "/api/websites", { name: "Acme", domain: "acme.com" }, token);
    check("POST /api/websites 201 + kl_ prefix", r.status === 201 && r.json.api_key && r.json.api_key.startsWith("kl_"), r.json && r.json.api_key);
    const apiKey = r.json && r.json.api_key;
    const siteId = r.json && r.json.id;

    r = await req(server, "PUT", "/api/websites/" + siteId, {
      widget_config: {
        theme: "blue",
        botName: "Acme Bot",
        greeting: "Hi",
        discountCode: "SWITCH20",
        requireLead: true,
        tone: "concise",
        languagePreference: "sv",
        slackWebhookUrl: "https://hooks.slack.com/services/test",
        discordWebhookUrl: "https://discord.com/api/webhooks/test",
        emailNotifications: true,
      }
    }, token);
    check("PUT /api/websites/:id saves launch feedback settings", r.status === 200 && r.json.widget_config.tone === "concise" && r.json.widget_config.languagePreference === "sv");

    r = await req(server, "GET", "/api/websites/public/" + apiKey);
    const publicCfg = r.json && r.json.widget_config;
    check("GET /api/websites/public/:key strips private fields",
      r.status === 200 && publicCfg && publicCfg.discountCode === undefined && publicCfg.slackWebhookUrl === undefined && publicCfg.discordWebhookUrl === undefined,
      "private fields " + (publicCfg && publicCfg.slackWebhookUrl === undefined ? "stripped" : "leaked"));

    r = await req(server, "GET", "/api/insights/usage", null, token);
    check("GET /api/insights/usage 200", r.status === 200 && r.json.limit === 100 && typeof r.json.projected === "number", JSON.stringify(r.json));

    r = await req(server, "GET", "/api/insights/knowledge-gaps", null, token);
    check("GET /api/insights/knowledge-gaps 200", r.status === 200 && Array.isArray(r.json));

    // SSRF guard
    r = await req(server, "POST", `/api/training/${siteId}/url`, { url: "http://169.254.169.254/latest/meta-data/" }, token);
    check("SSRF guard blocks 169.254.169.254", r.status === 400 && /Disallowed|private|reserved/i.test(r.raw || ""), "status=" + r.status + " body=" + r.raw);

    r = await req(server, "POST", `/api/training/${siteId}/url`, { url: "http://localhost:6379/" }, token);
    check("SSRF guard blocks localhost", r.status === 400, "status=" + r.status);

    r = await req(server, "POST", `/api/training/${siteId}/url`, { url: "file:///etc/passwd" }, token);
    check("SSRF guard blocks file://", r.status === 400, "status=" + r.status);

    // Body size cap: send 4001-char message
    r = await req(server, "POST", "/api/chat", { api_key: apiKey, message: "x".repeat(4001) });
    check("Chat message > 4kB → 413", r.status === 413);

    // Stripe webhook missing signature → 400
    r = await req(server, "POST", "/api/stripe/webhook", { fake: "event" });
    check("Stripe webhook unsigned → 400", r.status === 400);

    // Landing page
    r = await req(server, "GET", "/");
    check("GET / 200 (landing)", r.status === 200 && /Klemly/.test(r.raw));

    // Widget JS asset
    r = await req(server, "GET", "/widget/klemly.js");
    check("GET /widget/klemly.js 200", r.status === 200 && /Klemly/.test(r.raw));

    // Dashboard
    r = await req(server, "GET", "/dashboard");
    check("GET /dashboard 200", r.status === 200 && /Klemly Dashboard/.test(r.raw));

  } catch (e) {
    console.error("Smoke test crashed:", e);
    process.exitCode = 1;
  } finally {
    server.close();
  }

  const failed = results.filter(r => !r.ok);
  console.log("\n" + (failed.length ? `❌ ${failed.length} of ${results.length} failed` : `✅ all ${results.length} checks passed`));
  if (failed.length) process.exitCode = 1;
})();
