# Klemly

> AI chatbot widget for any website. Trains on your content. 13 languages. $0 to start.

Klemly is an open-source AI chat widget SaaS — an Intercom alternative for the rest of us.
One line of JavaScript embeds a fully-trained AI on any site, with lead capture, human escalation, sentiment scoring, multi-language, and competitor win-back built in.

## Features

- **One-line embed** — vanilla JS, no framework dependencies
- **Train on your content** — URLs, PDFs, or plain text → vector search via OpenAI embeddings
- **GPT-4o-mini powered** — fast and cheap (~$0.0002 per chat)
- **13 languages auto-detected** from the visitor's browser
- **Sentiment scoring** — flags frustrated customers in real time
- **Human takeover** — email + Slack notifications, dashboard reply
- **Competitor win-back** — auto-discount when visitor mentions Intercom, Drift, etc.
- **10 theme colors** + custom bot name and greeting
- **Lead capture** — gates chat behind name + email, exports to CSV
- **Stripe subscriptions** built in (Free / Pro $19 / Business $49)
- **SQLite by default** — zero infrastructure to get started

## One-command deploy (local dev)

```bash
git clone <this repo> klemly
cd klemly
cp .env.example .env       # fill in OPENAI_API_KEY at minimum
npm install
npm start
```

That is it. Open http://localhost:3000 — landing page is up, dashboard at /dashboard.

## Required environment variables

Only `OPENAI_API_KEY` and `JWT_SECRET` are needed to boot. Everything else is optional and gracefully degrades.

```bash
OPENAI_API_KEY=sk-...
JWT_SECRET=$(node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")
```

To enable subscriptions, add Stripe keys. To enable human-takeover notifications, add SMTP or Slack webhook. See `.env.example`.

See **SECRETS_ROTATION.md** for the secret rotation runbook.

## Production deploy

### Option 1 — Railway (recommended, 30 seconds)
1. Push this repo to GitHub
2. Create new Railway project → "Deploy from GitHub repo"
3. Add env vars from `.env.example`
4. Railway gives you a URL — set `BASE_URL` to that URL
5. Done.

### Option 2 — Fly.io
```bash
fly launch --now
fly secrets set OPENAI_API_KEY=sk-... JWT_SECRET=...
```

### Option 3 — Render
- Connect repo → new Web Service → build `npm install`, start `npm start`
- Add env vars
- Attach a 1GB persistent disk mounted at `/data` and set `DB_PATH=/data/klemly.db`

### Option 4 — Self-host (your own VPS)
```bash
git clone ... && cd klemly && npm install
pm2 start server.js --name klemly
# Optional: put behind nginx with TLS
```

## Embedding the widget on a site

```html
<script
  src="https://klemly.com/widget/klemly.js"
  data-key="kl_your_api_key"
  data-theme="blue">
</script>
```

Get your `data-key` from the dashboard after creating a website. Themes: `blue`, `green`, `orange`, `dark`, `pink`, `teal`, `purple`, `red`, `yellow`, `slate`.

## Architecture

```
klemly/
├── server.js                  Express bootstrap
├── widget/klemly.js           One-line embed (vanilla JS, ~13 KB)
├── landing/index.html         Marketing site
├── public/                    Dashboard SPA (no framework)
├── src/
│   ├── db.js                  SQLite + schema bootstrap
│   ├── middleware/auth.js     JWT + plan limits
│   ├── utils/ssrfGuard.js     SSRF-safe URL validation
│   ├── routes/
│   │   ├── auth.js            register / login / logout-all / me
│   │   ├── websites.js        CRUD + public config endpoint
│   │   ├── training.js        PDF / URL / text ingestion
│   │   ├── chat.js            Widget endpoint + dashboard reply
│   │   ├── conversations.js   Search, stats, delete
│   │   ├── leads.js           List + CSV export
│   │   ├── stripe.js          Checkout, portal
│   │   └── stripeWebhook.js   Webhook (raw body)
│   └── services/
│       ├── openaiClient.js    Shared OpenAI SDK client
│       ├── openai.js          Chat completion + competitor rules
│       ├── embeddings.js      Vector search (cosine similarity)
│       ├── sentiment.js       Keyword-based frustration scoring
│       └── notify.js          Email + Slack escalation
└── marketing/                 Launch checklist, video script, SEO
```

## How retrieval works

1. On training, content is chunked (~1600 chars) and embedded with `text-embedding-3-small` (batched 20-at-a-time).
2. On chat, the user message is embedded and compared cosine-style against all chunks.
3. Top 5 chunks above 0.25 similarity are injected into the system prompt.
4. `gpt-4o-mini` answers using ONLY that context, in the visitor's detected language.
5. If no chunks match, the bot escalates and notifies the human.

Embeddings live in SQLite as JSON arrays. For 10k+ chunks per website, swap in `sqlite-vec` or pgvector.

## Security posture

- Bearer-token auth (JWT) for the dashboard. `token_version` column allows force-logout-everywhere.
- Login rate-limited (8 / 15 min / IP), registration rate-limited (10 / hour / IP).
- Training URL scraper has an SSRF guard (`src/utils/ssrfGuard.js`) — rejects non-http(s), private/loopback/link-local/reserved IPs, validates every redirect hop.
- Helmet CSP enabled on dashboard + landing. Widget served without CSP because it embeds on third-party sites.
- Stripe webhook split into its own route file so the raw body reaches signature verification.
- Body limits: 1 MB global JSON, 4 KB chat message, 5 MB PDF upload, 1 MB text training.
- Boot refuses to start without `JWT_SECRET`.

## Pricing model (default plans)

| Plan     | Sessions/mo | Websites | Price  |
|----------|-------------|----------|--------|
| Free     | 100         | 1        | $0     |
| Pro      | 2,000       | 3        | $19/mo |
| Business | 10,000      | 10       | $49/mo |

Edit limits in `src/middleware/auth.js`.

## Cost math

- OpenAI: ~$0.0002 per chat (gpt-4o-mini + embeddings)
- 2,000 chats = ~$0.40 in API cost → 98% margin on a $19 plan

## Roadmap

- [ ] Vector store swap (sqlite-vec / pgvector) for large knowledge bases
- [ ] Telegram + WhatsApp channels
- [ ] Postgres adapter
- [ ] Voice / audio messages
- [ ] White-label custom domain
- [ ] Chrome extension to "train from current tab"

## License

MIT.

## Credits

Built with `express`, `better-sqlite3`, `openai`, `stripe`, `cheerio`, `pdf-parse`, and zero front-end frameworks.

— Made with ☕ for indie makers.
