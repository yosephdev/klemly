import React from 'react';
import {
  AbsoluteFill,
  Easing,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
} from 'remotion';
import './style.css';

type DemoProps = {
  brand: string;
  url: string;
};

export const KlemlyDemo: React.FC<DemoProps> = ({brand, url}) => {
  return (
    <AbsoluteFill className="video">
      <Gradient />
      <Sequence from={0} durationInFrames={90}>
        <Hook brand={brand} />
      </Sequence>
      <Sequence from={90} durationInFrames={150}>
        <EmbedScene brand={brand} />
      </Sequence>
      <Sequence from={240} durationInFrames={180}>
        <TrainingScene />
      </Sequence>
      <Sequence from={420} durationInFrames={210}>
        <ConversationScene />
      </Sequence>
      <Sequence from={630} durationInFrames={150}>
        <HandoffScene />
      </Sequence>
      <Sequence from={780} durationInFrames={120}>
        <Outro brand={brand} url={url} />
      </Sequence>
    </AbsoluteFill>
  );
};

const Gradient: React.FC = () => {
  const frame = useCurrentFrame();
  const drift = interpolate(frame, [0, 900], [-40, 40], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        background:
          'radial-gradient(circle at 18% 18%, rgba(37,99,235,0.16), transparent 24%), radial-gradient(circle at 82% 22%, rgba(124,58,237,0.13), transparent 24%), linear-gradient(135deg, #f8fafc 0%, #ffffff 45%, #eff6ff 100%)',
        transform: `translateX(${drift}px)`,
      }}
    />
  );
};

const Hook: React.FC<{brand: string}> = ({brand}) => {
  const frame = useCurrentFrame();
  const title = spring({frame, fps: 30, config: {damping: 18, stiffness: 120}});
  const sub = spring({frame: frame - 20, fps: 30, config: {damping: 20}});

  return (
    <AbsoluteFill className="center">
      <div className="eyebrow fade">AI support without enterprise pricing</div>
      <h1
        className="hero-title"
        style={{
          opacity: title,
          transform: `translateY(${interpolate(title, [0, 1], [36, 0])}px)`,
        }}
      >
        Most chat tools are built for big teams.
        <br />
        <span>{brand}</span> is built for shipping today.
      </h1>
      <p
        className="hero-sub"
        style={{
          opacity: sub,
          transform: `translateY(${interpolate(sub, [0, 1], [22, 0])}px)`,
        }}
      >
        One script tag. Your content. Grounded AI answers. Human handoff.
      </p>
    </AbsoluteFill>
  );
};

const EmbedScene: React.FC<{brand: string}> = ({brand}) => {
  const frame = useCurrentFrame();
  const snippet = `<script src="https://klemly.com/widget/klemly.js"\n        data-key="kl_live_demo"\n        data-theme="blue"></script>`;
  const codeProgress = Math.floor(
    interpolate(frame, [25, 105], [0, snippet.length], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }),
  );

  return (
    <AbsoluteFill className="scene two-col">
      <SceneCopy
        kicker="Step 1"
        title="Install with one line of code"
        body="Drop the widget into any website: Shopify, Webflow, WordPress, or plain HTML."
      />
      <div className="browser-card">
        <div className="browser-bar">
          <span />
          <span />
          <span />
          <strong>index.html</strong>
        </div>
        <pre className="code">{snippet.slice(0, codeProgress)}</pre>
        <div
          className="site-preview"
          style={{opacity: interpolate(frame, [110, 130], [0, 1], {extrapolateRight: 'clamp'})}}
        >
          <div>
            <b>{brand} demo store</b>
            <p>Ask us anything.</p>
          </div>
          <ChatBubble />
        </div>
      </div>
    </AbsoluteFill>
  );
};

const TrainingScene: React.FC = () => {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [45, 120], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  return (
    <AbsoluteFill className="scene two-col reverse">
      <DashboardPanel>
        <div className="panel-title">Train your AI</div>
        <SourceRow active label="https://example.com/help" type="URL" delay={10} />
        <SourceRow active={frame > 35} label="Company FAQ.pdf" type="PDF" delay={35} />
        <SourceRow active={frame > 70} label="Refund policy" type="Text" delay={70} />
        <div className="progress-wrap">
          <div className="progress-label">
            <span>Indexing content</span>
            <b>{Math.round(progress)}%</b>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{width: `${progress}%`}} />
          </div>
        </div>
        <div className="chunks">{progress > 94 ? '47 grounded chunks ready' : 'Finding answers in your content...'}</div>
      </DashboardPanel>
      <SceneCopy
        kicker="Step 2"
        title="Train from URLs, PDFs, or pasted text"
        body="Klemly indexes your real support knowledge so the bot answers from context instead of guessing."
      />
    </AbsoluteFill>
  );
};

const ConversationScene: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill className="scene two-col">
      <SceneCopy
        kicker="Step 3"
        title="Answer visitors in their language"
        body="The widget detects the visitor language and responds with concise, grounded support answers."
      />
      <Phone>
        <Message from="bot" delay={10}>Hi! How can I help today?</Message>
        <Message from="user" delay={45}>Do you offer refunds?</Message>
        <Message from="bot" delay={85}>Yes. You can request a refund within 14 days if the order has not shipped.</Message>
        <Message from="user" delay={130}>Bietet ihr Rückerstattungen an?</Message>
        <Message from="bot" delay={165}>Ja, innerhalb von 14 Tagen, solange die Bestellung noch nicht versendet wurde.</Message>
        <div
          className="citation"
          style={{opacity: interpolate(frame, [115, 135], [0, 1], {extrapolateRight: 'clamp'})}}
        >
          Source: Refund policy
        </div>
      </Phone>
    </AbsoluteFill>
  );
};

const HandoffScene: React.FC = () => {
  const frame = useCurrentFrame();
  const alertIn = spring({frame: frame - 35, fps: 30, config: {damping: 18}});

  return (
    <AbsoluteFill className="scene two-col reverse">
      <DashboardPanel>
        <div className="panel-title">Conversations</div>
        <InboxRow name="Maja" site="Demo store" score="42" />
        <InboxRow name="Sam" site="Pricing page" score="61" />
        <div
          className="alert-row"
          style={{
            opacity: alertIn,
            transform: `scale(${interpolate(alertIn, [0, 1], [0.94, 1])})`,
          }}
        >
          <div>
            <b>Frustration 82</b>
            <span>Visitor needs human help</span>
          </div>
          <button>Reply</button>
        </div>
        <div className="reply-box">Hey, I am jumping in personally.</div>
      </DashboardPanel>
      <SceneCopy
        kicker="Step 4"
        title="Escalate before customers churn"
        body="Sentiment alerts and dashboard replies let a real human step in when the AI should stop."
      />
    </AbsoluteFill>
  );
};

const Outro: React.FC<DemoProps> = ({brand, url}) => {
  const frame = useCurrentFrame();
  const logo = spring({frame, fps: 30, config: {damping: 18}});

  return (
    <AbsoluteFill className="center outro">
      <div
        className="logo-lockup"
        style={{
          opacity: logo,
          transform: `translateY(${interpolate(logo, [0, 1], [30, 0])}px)`,
        }}
      >
        <div className="logo-mark">K</div>
        <div>{brand}</div>
      </div>
      <h2>AI support that launches in minutes</h2>
      <p>Free for 100 chats/month • Open source • {url}</p>
    </AbsoluteFill>
  );
};

const SceneCopy: React.FC<{kicker: string; title: string; body: string}> = ({kicker, title, body}) => {
  const frame = useCurrentFrame();
  const enter = spring({frame, fps: 30, config: {damping: 20}});

  return (
    <div
      className="scene-copy"
      style={{
        opacity: enter,
        transform: `translateX(${interpolate(enter, [0, 1], [-28, 0])}px)`,
      }}
    >
      <div className="eyebrow">{kicker}</div>
      <h2>{title}</h2>
      <p>{body}</p>
    </div>
  );
};

const DashboardPanel: React.FC<{children: React.ReactNode}> = ({children}) => {
  return (
    <div className="dashboard">
      <div className="dash-sidebar">
        <div className="dash-brand">Klemly</div>
        <span />
        <span />
        <span />
      </div>
      <div className="dash-main">{children}</div>
    </div>
  );
};

const SourceRow: React.FC<{active: boolean; label: string; type: string; delay: number}> = ({active, label, type, delay}) => {
  const frame = useCurrentFrame();
  const enter = spring({frame: frame - delay, fps: 30, config: {damping: 18}});
  return (
    <div className="source-row" style={{opacity: active ? enter : 0.25}}>
      <span className="source-check">{active ? '✓' : ''}</span>
      <div>
        <b>{label}</b>
        <small>{type}</small>
      </div>
    </div>
  );
};

const Phone: React.FC<{children: React.ReactNode}> = ({children}) => {
  return (
    <div className="phone">
      <div className="phone-head">
        <div className="avatar">K</div>
        <div>
          <b>Klemly Assistant</b>
          <span>Online</span>
        </div>
      </div>
      <div className="phone-body">{children}</div>
    </div>
  );
};

const Message: React.FC<{from: 'bot' | 'user'; delay: number; children: React.ReactNode}> = ({from, delay, children}) => {
  const frame = useCurrentFrame();
  const enter = spring({frame: frame - delay, fps: 30, config: {damping: 18}});
  return (
    <div
      className={`message ${from}`}
      style={{
        opacity: enter,
        transform: `translateY(${interpolate(enter, [0, 1], [18, 0])}px)`,
      }}
    >
      {children}
    </div>
  );
};

const InboxRow: React.FC<{name: string; site: string; score: string}> = ({name, site, score}) => (
  <div className="inbox-row">
    <div>
      <b>{name}</b>
      <span>{site}</span>
    </div>
    <strong>{score}</strong>
  </div>
);

const ChatBubble: React.FC = () => {
  const frame = useCurrentFrame();
  const pulse = interpolate(frame % 60, [0, 30, 60], [1, 1.08, 1]);
  return (
    <div className="chat-bubble" style={{transform: `scale(${pulse})`}}>
      K
    </div>
  );
};
