import React from 'react';
import {AbsoluteFill} from 'remotion';
import './product-hunt.css';

type GalleryProps = {
  slide: 1 | 2 | 3 | 4 | 5;
};

const slides = {
  1: {
    eyebrow: 'Open-source AI support',
    title: 'Launch an AI support widget in minutes',
    body: 'Train on your content. Embed with one script tag. Escalate to a human when it should stop.',
    visual: 'hero',
  },
  2: {
    eyebrow: 'One-line install',
    title: 'Works on any website',
    body: 'Shopify, Webflow, WordPress, custom apps, or plain HTML. Copy, paste, ship.',
    visual: 'install',
  },
  3: {
    eyebrow: 'Grounded answers',
    title: 'Train from URLs, PDFs, and text',
    body: 'Klemly answers from your knowledge base instead of inventing policy or product details.',
    visual: 'train',
  },
  4: {
    eyebrow: 'Human handoff',
    title: 'Catch frustrated customers before they churn',
    body: 'Sentiment alerts, lead capture, and dashboard replies keep support human when it matters.',
    visual: 'handoff',
  },
  5: {
    eyebrow: 'Simple pricing',
    title: 'The focused Intercom alternative for small teams',
    body: 'Free for 100 chats/month. Pro from $19/month. No enterprise pricing trap.',
    visual: 'pricing',
  },
} as const;

export const ProductHuntGallery: React.FC<GalleryProps> = ({slide}) => {
  const data = slides[slide];
  return (
    <AbsoluteFill className="ph-slide">
      <div className="ph-bg" />
      <div className="ph-copy">
        <div className="ph-brand"><span>K</span>Klemly</div>
        <div className="ph-eyebrow">{data.eyebrow}</div>
        <h1>{data.title}</h1>
        <p>{data.body}</p>
        <div className="ph-chips">
          <span>13 languages</span>
          <span>Lead capture</span>
          <span>Human handoff</span>
        </div>
      </div>
      <div className="ph-visual">
        {data.visual === 'hero' && <HeroVisual />}
        {data.visual === 'install' && <InstallVisual />}
        {data.visual === 'train' && <TrainVisual />}
        {data.visual === 'handoff' && <HandoffVisual />}
        {data.visual === 'pricing' && <PricingVisual />}
      </div>
    </AbsoluteFill>
  );
};

export const ProductHuntThumbnail: React.FC = () => (
  <AbsoluteFill className="ph-thumb">
    <div className="ph-thumb-mark">K</div>
    <div className="ph-thumb-name">Klemly</div>
    <div className="ph-thumb-line">AI support widget</div>
  </AbsoluteFill>
);

const HeroVisual = () => (
  <div className="ph-browser">
    <div className="ph-browser-top"><span /><span /><span />klemly.com</div>
    <div className="ph-landing">
      <div>
        <strong>AI that sounds like your brand</strong>
        <small>Free for 100 chats/month</small>
      </div>
      <div className="ph-widget">
        <b>K</b>
        <p>Ask me anything</p>
      </div>
    </div>
  </div>
);

const InstallVisual = () => (
  <div className="ph-code-card">
    <div className="ph-browser-top"><span /><span /><span />index.html</div>
    <pre>{`<script src="https://klemly.com/widget/klemly.js"\n        data-key="kl_your_api_key"\n        data-theme="blue"></script>`}</pre>
    <div className="ph-copy-row">
      <span>Copied embed code</span>
      <b>Ready to paste</b>
    </div>
  </div>
);

const TrainVisual = () => (
  <div className="ph-dashboard">
    <div className="ph-side">Klemly<span /><span /><span /></div>
    <div className="ph-panel">
      <h2>Train your AI</h2>
      <Source label="https://example.com/help" type="URL" />
      <Source label="Company FAQ.pdf" type="PDF" />
      <Source label="Refund policy" type="Text" />
      <div className="ph-progress"><span /></div>
      <b>47 grounded chunks ready</b>
    </div>
  </div>
);

const HandoffVisual = () => (
  <div className="ph-inbox">
    <h2>Conversations</h2>
    <Inbox name="Maja" score="42" />
    <Inbox name="Sam" score="61" />
    <div className="ph-alert">
      <div><b>Frustration 82</b><span>Visitor needs human help</span></div>
      <button>Reply</button>
    </div>
    <div className="ph-reply">Hey, I am jumping in personally.</div>
  </div>
);

const PricingVisual = () => (
  <div className="ph-pricing">
    <Plan name="Free" price="$0" text="100 chats/month" />
    <Plan featured name="Pro" price="$19" text="2,000 chats/month" />
    <Plan name="Business" price="$49" text="10,000 chats/month" />
  </div>
);

const Source = ({label, type}: {label: string; type: string}) => (
  <div className="ph-source"><span>✓</span><div><b>{label}</b><small>{type}</small></div></div>
);

const Inbox = ({name, score}: {name: string; score: string}) => (
  <div className="ph-inbox-row"><div><b>{name}</b><span>Demo store</span></div><strong>{score}</strong></div>
);

const Plan = ({name, price, text, featured}: {name: string; price: string; text: string; featured?: boolean}) => (
  <div className={featured ? 'ph-plan featured' : 'ph-plan'}>
    <span>{name}</span>
    <b>{price}</b>
    <small>{text}</small>
  </div>
);
