# Klemly Remotion Demo

This folder contains a 30-second launch demo video built with Remotion.

## Preview

```bash
npm run video:dev
```

Open the Remotion Studio URL and select `KlemlyDemo`.

## Render

```bash
npm run video:render
```

The video is written to:

```text
out/klemly-demo.mp4
```

## Storyboard

1. Hook: Klemly as a smaller support-chat alternative
2. Install: one script tag
3. Train: URL, PDF, pasted text
4. Answer: grounded multilingual widget replies
5. Handoff: frustration alert and human reply
6. CTA: free for 100 chats/month

Remotion setup follows the official existing-project pattern: `remotion/index.ts` registers `Root.tsx`, and `Root.tsx` exposes a `Composition`.
