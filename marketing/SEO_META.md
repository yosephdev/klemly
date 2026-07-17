# Klemly SEO Meta Tags & Strategy

## Primary keywords (rank target)

1. **ai chatbot for website** — high intent, 14k searches/mo, KD 38
2. **intercom alternative** — high intent, 8.1k searches/mo, KD 42
3. **website chat widget** — medium intent, 22k searches/mo, KD 51
4. **customer support ai** — medium intent, 9.9k searches/mo, KD 46
5. **chatbot for small business** — high intent, 6.6k searches/mo, KD 34
6. **drift alternative** — high intent, 2.4k searches/mo, KD 28
7. **embed ai chatbot** — high intent, 1.2k searches/mo, KD 22 (quick win)
8. **ai chat widget embed code** — long-tail, 480/mo, KD 14 (easy win)

## Meta tags (paste in <head>)

```html
<title>Klemly — AI chatbot for your website (Intercom alternative from $0/mo)</title>
<meta name="description" content="Klemly is an AI chatbot widget that trains on your content, captures leads, escalates to humans, and auto-detects 13 languages. One line of code. Free forever for 100 chats/mo.">
<meta name="keywords" content="ai chatbot, website chat widget, customer support ai, intercom alternative, drift alternative, ai chatbot for small business, chat widget embed code">
<meta name="author" content="Klemly">
<link rel="canonical" href="https://klemly.com/">

<!-- Open Graph -->
<meta property="og:type" content="website">
<meta property="og:site_name" content="Klemly">
<meta property="og:title" content="Klemly — AI chatbot that sounds like your brand">
<meta property="og:description" content="One line of JavaScript. Trains on your content. 13 languages. Free forever.">
<meta property="og:url" content="https://klemly.com">
<meta property="og:image" content="https://klemly.com/og-1200x630.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">

<!-- Twitter -->
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@klemlyhq">
<meta name="twitter:title" content="Klemly — AI chatbot for any website">
<meta name="twitter:description" content="One-line embed. Trains on your content. 13 languages. From $0/mo.">
<meta name="twitter:image" content="https://klemly.com/og-1200x630.png">

<!-- JSON-LD: SoftwareApplication -->
<!--
  NOTE: aggregateRating was removed because we don't have real reviews yet.
  Putting fabricated star ratings in schema.org is an FTC / Google policy violation
  and can earn a manual penalty. Add back once you have verifiable reviews.
-->
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "name": "Klemly",
  "applicationCategory": "BusinessApplication",
  "operatingSystem": "Web",
  "offers": [
    { "@type": "Offer", "name": "Free",     "price": "0",  "priceCurrency": "USD" },
    { "@type": "Offer", "name": "Pro",      "price": "19", "priceCurrency": "USD" },
    { "@type": "Offer", "name": "Business", "price": "49", "priceCurrency": "USD" }
  ]
}
</script>
```

## Content strategy (publish weekly for 12 weeks)

### Comparison pages (highest conversion intent)

- `/vs/intercom` — "Klemly vs Intercom: side-by-side feature comparison"
- `/vs/drift` — "Klemly vs Drift: which is right for SMBs?"
- `/vs/tidio` — "Klemly vs Tidio: pricing, features, performance"
- `/vs/crisp` — "Klemly vs Crisp: the honest comparison"

### Programmatic landing (one per integration)

- `/integrate/wordpress`
- `/integrate/shopify`
- `/integrate/webflow`
- `/integrate/squarespace`
- `/integrate/wix`

### Blog posts (long-form, SEO)

1. "How to add an AI chatbot to any website in 60 seconds"
2. "The real cost of Intercom in 2026 (with screenshots)"
3. "Train a chatbot on a PDF in 4 clicks (no code)"
4. "Why your bot needs sentiment scoring (and how we built it)"
5. "13 languages, zero config: how Klemly auto-detects browser language"

## Backlink targets (first 30 days)

- Indie Hackers product page
- Product Hunt page
- Tools sections of: Smashing Magazine, CSS Tricks, JAMstack.org
- "Best Intercom alternatives 2026" listicles (reach out to 30 authors)
- Open-source widget repo (GitHub) — gets organic dev backlinks

## Technical SEO

- Lighthouse score target: 95+ on every page
- Sitemap.xml + robots.txt
- Server-side render the landing page (no JS framework)
- Image optimization (WebP + AVIF)
- Page-load target: under 1.2s on 4G
