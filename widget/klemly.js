(function () {
  "use strict";
  var script = document.currentScript || document.querySelector("script[data-key]");
  if (!script) return;
  var API_KEY  = script.getAttribute("data-key");
  var API_BASE = script.getAttribute("data-api") || (script.src ? new URL(script.src).origin : "");
  var THEME    = script.getAttribute("data-theme") || "blue";
  if (!API_KEY) { console.warn("[Klemly] data-key missing"); return; }

  var THEMES = {
    blue:   { p: "#2563eb", t: "#fff", b: "#f1f5f9" },
    green:  { p: "#16a34a", t: "#fff", b: "#f0fdf4" },
    orange: { p: "#ea580c", t: "#fff", b: "#fff7ed" },
    dark:   { p: "#1e293b", t: "#fff", b: "#f1f5f9" },
    pink:   { p: "#db2777", t: "#fff", b: "#fdf2f8" },
    teal:   { p: "#0d9488", t: "#fff", b: "#f0fdfa" },
    purple: { p: "#7c3aed", t: "#fff", b: "#f5f3ff" },
    red:    { p: "#dc2626", t: "#fff", b: "#fef2f2" },
    yellow: { p: "#d97706", t: "#fff", b: "#fffbeb" },
    slate:  { p: "#475569", t: "#fff", b: "#f1f5f9" }
  };
  var T = THEMES[THEME] || THEMES.blue;

  // Derive a second, darker shade so every theme gets a rich gradient header/launcher.
  function adjust(hex, amt) {
    var n = parseInt(hex.replace("#", ""), 16);
    var r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amt));
    var g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    var b = Math.max(0, Math.min(255, (n & 255) + amt));
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }
  var GRAD = "linear-gradient(135deg, " + adjust(T.p, 18) + ", " + adjust(T.p, -34) + ")";

  var I18N = {
    en: { greet:"Hi there! 👋 How can I help today?", ph:"Type a message...",      name:"Your name",     email:"Your email",     start:"Start chatting",  before:"Before we start",  powered:"Powered by Klemly",      esc:"A human agent has been notified and will respond shortly.", sugg:["What can you do?","Talk to a human"] },
    es: { greet:"¡Hola! 👋 ¿Cómo puedo ayudarte?",  ph:"Escribe un mensaje...",  name:"Tu nombre",     email:"Tu correo",      start:"Iniciar",         before:"Antes de comenzar", powered:"Con tecnología de Klemly", esc:"Un agente humano ha sido notificado.", sugg:["¿Qué puedes hacer?","Hablar con una persona"] },
    de: { greet:"Hallo! 👋 Wie kann ich helfen?",   ph:"Nachricht eingeben...",  name:"Ihr Name",      email:"Ihre E-Mail",    start:"Chat starten",    before:"Bevor wir beginnen", powered:"Powered by Klemly",      esc:"Ein menschlicher Agent wurde benachrichtigt.", sugg:["Was kannst du?","Mit einem Menschen sprechen"] },
    fr: { greet:"Bonjour ! 👋 Comment puis-je aider ?", ph:"Tapez un message...",    name:"Votre nom",     email:"Votre email",    start:"Démarrer",        before:"Avant de commencer", powered:"Propulsé par Klemly",     esc:"Un agent humain a été notifié.", sugg:["Que peux-tu faire ?","Parler à un humain"] },
    sv: { greet:"Hej! 👋 Hur kan jag hjälpa till?", ph:"Skriv ett meddelande...",name:"Ditt namn",     email:"Din e-post",     start:"Starta chatt",    before:"Innan vi börjar",    powered:"Drivs av Klemly",         esc:"En människa har meddelats.", sugg:["Vad kan du göra?","Prata med en människa"] },
    ja: { greet:"こんにちは！👋 ご用件は？",       ph:"メッセージを入力...",   name:"お名前",        email:"メールアドレス", start:"開始",            before:"開始前に",           powered:"Klemly提供",              esc:"担当者に通知しました。", sugg:["何ができますか？","担当者と話す"] },
    pt: { greet:"Olá! 👋 Como posso ajudar?",       ph:"Digite uma mensagem...", name:"Seu nome",      email:"Seu email",      start:"Iniciar",         before:"Antes de começar",   powered:"Por Klemly",              esc:"Um agente foi notificado.", sugg:["O que você faz?","Falar com uma pessoa"] },
    it: { greet:"Ciao! 👋 Come posso aiutarti?",    ph:"Scrivi un messaggio...", name:"Il tuo nome",   email:"La tua email",   start:"Inizia chat",     before:"Prima di iniziare",  powered:"Offerto da Klemly",       esc:"Un agente è stato avvisato.", sugg:["Cosa sai fare?","Parlare con una persona"] },
    nl: { greet:"Hallo! 👋 Hoe kan ik helpen?",     ph:"Typ een bericht...",     name:"Je naam",       email:"Je e-mail",      start:"Chat starten",    before:"Voordat we beginnen", powered:"Mogelijk gemaakt door Klemly", esc:"Een medewerker is op de hoogte gesteld.", sugg:["Wat kun je doen?","Met een mens praten"] },
    pl: { greet:"Cześć! 👋 W czym mogę pomóc?",     ph:"Napisz wiadomość...",    name:"Twoje imię",    email:"Twój e-mail",    start:"Rozpocznij czat", before:"Zanim zaczniemy",    powered:"Działa dzięki Klemly",   esc:"Konsultant został powiadomiony.", sugg:["Co potrafisz?","Porozmawiaj z człowiekiem"] },
    ko: { greet:"안녕하세요! 👋 무엇을 도와드릴까요?", ph:"메시지 입력...",        name:"이름",          email:"이메일",         start:"시작",            before:"시작하기 전에",      powered:"Klemly 제공",             esc:"담당자에게 알렸습니다.", sugg:["무엇을 할 수 있나요?","상담원과 대화하기"] },
    zh: { greet:"你好！👋 有什么可以帮您？",         ph:"输入消息...",            name:"姓名",          email:"邮箱",           start:"开始",            before:"开始前",             powered:"由 Klemly 提供",          esc:"已通知人工客服。", sugg:["你能做什么？","联系人工客服"] },
    ar: { greet:"مرحبا! 👋 كيف أساعدك؟",            ph:"اكتب رسالة...",          name:"اسمك",          email:"بريدك",         start:"ابدأ",           before:"قبل أن نبدأ",        powered:"مدعوم من Klemly",         esc:"تم إخطار وكيل بشري.", sugg:["ماذا يمكنك أن تفعل؟","التحدث إلى شخص"] }
  };
  function detectLang() {
    var l = (navigator.language || "en").split("-")[0].toLowerCase();
    return I18N[l] ? l : "en";
  }
  var lang = detectLang();
  var L = I18N[lang];
  var SUGG = L.sugg || I18N.en.sugg;
  var RTL = lang === "ar";

  function makeVisitorId() { return "v_" + Math.random().toString(36).slice(2) + Date.now().toString(36); }
  function getVisitorId() {
    try {
      var k = "klemly_vid", v = localStorage.getItem(k);
      if (!v) { v = makeVisitorId(); localStorage.setItem(k, v); }
      return v;
    } catch (_) { return makeVisitorId(); }
  }

  var state = {
    open: false, convId: null, leadDone: false, leadName: "", leadEmail: "",
    chipsShown: false, sentAny: false,
    visitorId: getVisitorId(),
    config: { botName: "AI Assistant", requireLead: true, greeting: L.greet, removeBrand: false }
  };

  // Shared brand mark (gradient defined once, globally, to avoid duplicate-id issues).
  var MARK = '<svg viewBox="0 0 512 512" aria-hidden="true"><path fill="url(#klemly-kg)" d="M104 48h304c30.928 0 56 25.072 56 56v208c0 30.928-25.072 56-56 56H214.6l-88.2 79.4c-10.3 9.3-26.8 2-26.8-11.9V368h-.6c-30.928 0-56-25.072-56-56V104c0-30.928 25.072-56 56-56z"/><path fill="#fff" d="M178 132h45v68l62-68h56l-74.5 81L344 294h-58l-47-64-16 17.5V294h-45z"/></svg>';
  var ICON_CHAT  = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg>';
  var ICON_CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.4 5L5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12 19 6.4 17.6 5 12 10.6z"/></svg>';

  var CSS =
    "#klemly-gd{position:absolute;width:0;height:0;overflow:hidden}" +
    "#klemly-fab{position:fixed;bottom:24px;" + (RTL ? "left:24px;" : "right:24px;") + "width:62px;height:62px;border-radius:50%;background:" + GRAD + ";border:0;cursor:pointer;box-shadow:0 8px 28px rgba(0,0,0,.22);display:flex;align-items:center;justify-content:center;z-index:99998;transition:transform .25s cubic-bezier(.34,1.56,.64,1),box-shadow .2s;font-family:system-ui,sans-serif}" +
    "#klemly-fab:hover{transform:scale(1.08)}" +
    "#klemly-fab:active{transform:scale(.96)}" +
    "#klemly-fab svg{width:27px;height:27px;fill:" + T.t + ";transition:transform .25s ease}" +
    "#klemly-fab.is-open svg{transform:rotate(90deg)}" +
    "#klemly-pulse{position:absolute;inset:0;border-radius:50%;box-shadow:0 0 0 0 " + hexa(T.p, .5) + ";animation:klemly-pulse 2.4s ease-out 3}" +
    "@keyframes klemly-pulse{0%{box-shadow:0 0 0 0 " + hexa(T.p, .5) + "}70%{box-shadow:0 0 0 16px " + hexa(T.p, 0) + "}100%{box-shadow:0 0 0 0 " + hexa(T.p, 0) + "}}" +
    "#klemly-badge{position:absolute;top:-3px;" + (RTL ? "left:-3px;" : "right:-3px;") + "background:#ef4444;color:#fff;border-radius:999px;font-size:11px;font-weight:700;min-width:20px;height:20px;line-height:20px;text-align:center;padding:0 5px;display:none;box-shadow:0 2px 6px rgba(0,0,0,.2)}" +
    // teaser
    "#klemly-teaser{position:fixed;bottom:96px;" + (RTL ? "left:24px;" : "right:24px;") + "max-width:280px;background:#fff;border-radius:16px;padding:14px 38px 14px 14px;box-shadow:0 12px 40px rgba(0,0,0,.16);z-index:99997;display:flex;gap:10px;align-items:flex-start;cursor:pointer;font-family:system-ui,-apple-system,sans-serif;opacity:0;transform:translateY(12px) scale(.96);transition:opacity .3s,transform .3s}" +
    "#klemly-teaser.show{opacity:1;transform:none}" +
    "#klemly-teaser .klemly-av{width:30px;height:30px;flex-shrink:0}" +
    "#klemly-teaser .kt-body{font-size:14px;line-height:1.45;color:#1e293b}" +
    "#klemly-teaser .kt-x{position:absolute;top:6px;" + (RTL ? "left:8px;" : "right:8px;") + "background:0;border:0;color:#94a3b8;font-size:18px;line-height:1;cursor:pointer;padding:2px}" +
    // window
    "#klemly-win{position:fixed;bottom:100px;" + (RTL ? "left:24px;" : "right:24px;") + "width:392px;max-width:calc(100vw - 32px);height:640px;max-height:calc(100vh - 130px);background:#fff;border-radius:20px;box-shadow:0 24px 70px rgba(0,0,0,.24),0 4px 12px rgba(0,0,0,.08);display:flex;flex-direction:column;z-index:99999;overflow:hidden;transform-origin:bottom " + (RTL ? "left" : "right") + ";transform:scale(.9) translateY(20px);opacity:0;pointer-events:none;transition:transform .32s cubic-bezier(.34,1.56,.64,1),opacity .22s;font-family:system-ui,-apple-system,sans-serif}" +
    "#klemly-win.open{transform:none;opacity:1;pointer-events:all}" +
    (RTL ? "#klemly-win{direction:rtl}" : "") +
    // header
    "#klemly-head{background:" + GRAD + ";padding:18px 18px 20px;color:" + T.t + ";display:flex;align-items:center;justify-content:space-between;position:relative}" +
    "#klemly-id{display:flex;align-items:center;gap:11px}" +
    "#klemly-ava{width:40px;height:40px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,.18);flex-shrink:0}" +
    "#klemly-ava svg{width:26px;height:26px;display:block}" +
    "#klemly-head h3{margin:0;font-size:16px;font-weight:700;letter-spacing:-.2px}" +
    "#klemly-head .status{margin-top:3px;font-size:12px;opacity:.9;display:flex;align-items:center;gap:6px}" +
    "#klemly-head .dot{width:8px;height:8px;background:#4ade80;border-radius:50%;box-shadow:0 0 0 3px " + hexa("#4ade80", .25) + "}" +
    "#klemly-x{background:rgba(255,255,255,.18);border:0;color:" + T.t + ";cursor:pointer;border-radius:50%;width:32px;height:32px;font-size:20px;line-height:1;display:flex;align-items:center;justify-content:center;transition:background .15s}" +
    "#klemly-x:hover{background:rgba(255,255,255,.32)}" +
    // messages
    "#klemly-msgs{flex:1;overflow-y:auto;padding:18px 16px;background:" + T.b + ";display:flex;flex-direction:column;gap:14px;scroll-behavior:smooth}" +
    "#klemly-msgs::-webkit-scrollbar{width:8px}#klemly-msgs::-webkit-scrollbar-thumb{background:rgba(100,116,139,.3);border-radius:8px}" +
    ".klemly-row{display:flex;gap:8px;align-items:flex-end;max-width:90%;animation:klemly-rise .35s cubic-bezier(.22,1,.36,1)}" +
    ".klemly-row.bot{align-self:flex-start}" +
    ".klemly-row.user{align-self:flex-end;flex-direction:row-reverse}" +
    "@keyframes klemly-rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}" +
    ".klemly-av{width:28px;height:28px;border-radius:50%;flex-shrink:0;overflow:hidden}" +
    ".klemly-av svg{width:28px;height:28px;display:block}" +
    ".klemly-av.spacer{visibility:hidden}" +
    ".klemly-bub{display:flex;flex-direction:column;min-width:0}" +
    ".klemly-msg{padding:11px 15px;border-radius:18px;font-size:14.5px;line-height:1.5;word-break:break-word}" +
    ".klemly-row.bot .klemly-msg{background:#fff;color:#1e293b;border-bottom-left-radius:5px;box-shadow:0 1px 3px rgba(0,0,0,.09)}" +
    ".klemly-row.user .klemly-msg{background:" + T.p + ";color:" + T.t + ";border-bottom-right-radius:5px}" +
    ".klemly-msg strong{font-weight:700}.klemly-row.bot .klemly-msg strong{color:#0f172a}" +
    ".klemly-msg a{color:inherit;text-decoration:underline}" +
    ".klemly-meta{font-size:10.5px;color:#94a3b8;margin:4px 6px 0}" +
    ".klemly-row.user .klemly-meta{text-align:" + (RTL ? "left" : "right") + "}" +
    ".klemly-typing{display:inline-flex;gap:5px;align-items:center;padding:5px 2px}" +
    ".klemly-dot{width:8px;height:8px;background:#94a3b8;border-radius:50%;animation:klemly-b 1.2s infinite}" +
    ".klemly-dot:nth-child(2){animation-delay:.18s}.klemly-dot:nth-child(3){animation-delay:.36s}" +
    "@keyframes klemly-b{0%,60%,100%{transform:translateY(0);opacity:.4}30%{transform:translateY(-6px);opacity:1}}" +
    // quick-reply chips
    "#klemly-chips{display:flex;flex-wrap:wrap;gap:8px;align-self:flex-start;max-width:90%;margin-left:36px}" +
    ".klemly-chip{background:#fff;border:1.5px solid " + hexa(T.p, .4) + ";color:" + T.p + ";border-radius:999px;padding:8px 14px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit;transition:background .15s,color .15s,transform .1s}" +
    ".klemly-chip:hover{background:" + T.p + ";color:" + T.t + "}.klemly-chip:active{transform:scale(.96)}" +
    // lead form
    "#klemly-lead{padding:24px;background:#fff;display:flex;flex-direction:column;gap:12px}" +
    "#klemly-lead h4{margin:0;font-size:17px;color:#0f172a;font-weight:700}" +
    "#klemly-lead p{margin:0 0 4px;font-size:13px;color:#64748b}" +
    ".klemly-in{border:1.5px solid #e2e8f0;border-radius:10px;padding:12px 14px;font-size:14px;outline:0;font-family:inherit;transition:border-color .15s,box-shadow .15s}" +
    ".klemly-in:focus{border-color:" + T.p + ";box-shadow:0 0 0 3px " + hexa(T.p, .15) + "}" +
    "#klemly-lead-btn{background:" + GRAD + ";color:" + T.t + ";border:0;border-radius:10px;padding:13px;font-size:15px;font-weight:700;cursor:pointer;margin-top:6px;transition:transform .12s,box-shadow .2s}" +
    "#klemly-lead-btn:hover{transform:translateY(-1px);box-shadow:0 8px 20px " + hexa(T.p, .3) + "}" +
    // composer
    "#klemly-foot{display:none;gap:8px;padding:12px 14px;border-top:1px solid #eef2f6;background:#fff;align-items:flex-end}" +
    "#klemly-input{flex:1;border:1.5px solid #e2e8f0;border-radius:14px;padding:11px 14px;font-size:14.5px;outline:0;resize:none;font-family:inherit;min-height:44px;max-height:120px;line-height:1.4;transition:border-color .15s,box-shadow .15s}" +
    "#klemly-input:focus{border-color:" + T.p + ";box-shadow:0 0 0 3px " + hexa(T.p, .12) + "}" +
    "#klemly-send{background:" + GRAD + ";color:" + T.t + ";border:0;border-radius:50%;width:44px;height:44px;flex-shrink:0;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:transform .12s,opacity .15s}" +
    "#klemly-send svg{width:19px;height:19px;fill:" + T.t + ";" + (RTL ? "transform:scaleX(-1)" : "") + "}" +
    "#klemly-send:hover{transform:scale(1.06)}#klemly-send:disabled{opacity:.45;cursor:default;transform:none}" +
    // brand + escalation
    "#klemly-brand{text-align:center;font-size:11px;color:#94a3b8;padding:7px;background:#fff}" +
    "#klemly-brand a{color:#94a3b8;text-decoration:none;font-weight:500}#klemly-brand a:hover{color:#64748b}" +
    "#klemly-esc{background:#fef3c7;border-top:1px solid #fde68a;padding:11px 14px;font-size:12.5px;color:#92400e;text-align:center}" +
    "@media(max-width:480px){#klemly-win{width:100vw;max-width:100vw;height:100vh;max-height:100vh;right:0;left:0;bottom:0;border-radius:0}#klemly-teaser{max-width:calc(100vw - 90px)}}";

  function hexa(hex, a) {
    var n = parseInt(hex.replace("#", ""), 16);
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }

  var style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);

  // global gradient def
  var gd = document.createElement("div");
  gd.id = "klemly-gd";
  gd.innerHTML = '<svg width="0" height="0"><defs><linearGradient id="klemly-kg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2563eb"/><stop offset="1" stop-color="#7c3aed"/></linearGradient></defs></svg>';
  document.body.appendChild(gd);

  var fab = document.createElement("button");
  fab.id = "klemly-fab";
  fab.setAttribute("aria-label", "Open chat");
  document.body.appendChild(fab);
  function paintFab() {
    fab.className = state.open ? "is-open" : "";
    fab.innerHTML = (state.open ? ICON_CLOSE : ICON_CHAT) +
      '<span id="klemly-badge">1</span>' +
      (state.open ? "" : '<span id="klemly-pulse"></span>');
  }
  paintFab();

  var win = document.createElement("div");
  win.id = "klemly-win";
  win.setAttribute("role", "dialog");
  win.setAttribute("aria-label", "Chat");
  win.innerHTML =
    '<div id="klemly-head"><div id="klemly-id"><span id="klemly-ava">' + MARK + '</span><div><h3 id="klemly-bot-name">Assistant</h3><div class="status"><span class="dot"></span><span>Online</span></div></div></div><button id="klemly-x" aria-label="Close">' + ICON_CLOSE + '</button></div>' +
    '<div id="klemly-msgs" aria-live="polite"></div>' +
    '<div id="klemly-esc" style="display:none">' + L.esc + '</div>' +
    '<div id="klemly-lead"><h4>' + L.before + '</h4><p>We would love to know who we are chatting with.</p>' +
    '<input class="klemly-in" id="klemly-lead-name" type="text" placeholder="' + L.name + '">' +
    '<input class="klemly-in" id="klemly-lead-email" type="email" placeholder="' + L.email + ' *">' +
    '<button id="klemly-lead-btn">' + L.start + '</button></div>' +
    '<div id="klemly-foot"><textarea id="klemly-input" rows="1" placeholder="' + L.ph + '"></textarea><button id="klemly-send" aria-label="Send" disabled><svg viewBox="0 0 24 24"><path d="M2 21l21-9L2 3v7l15 2-15 2v7z"/></svg></button></div>' +
    '<div id="klemly-brand"><a href="https://klemly.com" target="_blank" rel="noopener">' + L.powered + '</a></div>';
  document.body.appendChild(win);

  function $(id) { return document.getElementById(id); }

  if (API_BASE) {
    fetch(API_BASE + "/api/websites/public/" + encodeURIComponent(API_KEY))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data) return;
        var cfg = data.widget_config || {};
        state.config = Object.assign(state.config, cfg);
        if (cfg.botName) $("klemly-bot-name").textContent = cfg.botName;
        if (cfg.removeBrand) $("klemly-brand").style.display = "none";
        if (Array.isArray(cfg.suggestions) && cfg.suggestions.length) SUGG = cfg.suggestions;
        if (!cfg.requireLead) {
          state.leadDone = true;
          $("klemly-lead").style.display = "none";
          $("klemly-foot").style.display = "flex";
        }
      })
      .catch(function () {});
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function nowTime() { var d = new Date(); return pad(d.getHours()) + ":" + pad(d.getMinutes()); }

  function toggle() {
    state.open = !state.open;
    win.classList.toggle("open", state.open);
    paintFab();
    if (state.open) {
      dismissTeaser(true);
      fab.setAttribute("aria-label", "Close chat");
      if ($("klemly-msgs").children.length === 0) {
        addMsg("bot", state.config.greeting || L.greet);
        if (!state.chipsShown && !state.sentAny && state.leadDone) { state.chipsShown = true; showChips(); }
      }
      if (state.leadDone) setTimeout(function () { $("klemly-input").focus(); }, 300);
    } else {
      fab.setAttribute("aria-label", "Open chat");
    }
  }

  fab.addEventListener("click", toggle);
  $("klemly-x").addEventListener("click", toggle);

  $("klemly-lead-btn").addEventListener("click", function () {
    var email = $("klemly-lead-email").value.trim();
    if (!email || email.indexOf("@") < 1) {
      $("klemly-lead-email").style.borderColor = "#ef4444";
      return;
    }
    state.leadName  = $("klemly-lead-name").value.trim();
    state.leadEmail = email;
    state.leadDone  = true;
    $("klemly-lead").style.display = "none";
    $("klemly-foot").style.display = "flex";
    $("klemly-input").focus();
    if (!state.chipsShown && !state.sentAny) { state.chipsShown = true; showChips(); }
  });

  var input = $("klemly-input"), sendBtn = $("klemly-send");
  sendBtn.addEventListener("click", send);
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  });
  input.addEventListener("input", function () {
    this.style.height = "auto";
    this.style.height = Math.min(this.scrollHeight, 120) + "px";
    sendBtn.disabled = !this.value.trim();
  });

  function send() {
    var text = input.value.trim();
    if (!text) return;
    input.value = "";
    input.style.height = "auto";
    sendBtn.disabled = true;
    sendText(text);
  }

  function sendText(text) {
    if (text.length > 4000) { addMsg("bot", "Message too long (4000 char max)."); return; }
    removeChips();
    state.sentAny = true;
    addMsg("user", text);
    var typing = addTyping();

    fetch(API_BASE + "/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key:         API_KEY,
        message:         text,
        conversation_id: state.convId,
        visitor_id:      state.visitorId,
        lead_name:       state.leadName  || undefined,
        lead_email:      state.leadEmail || undefined,
        language:        lang
      })
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        typing.remove();
        if (data.error) { addMsg("bot", "Sorry: " + data.error); return; }
        state.convId = data.conversation_id;
        addMsg("bot", data.reply);
        if (data.escalated) $("klemly-esc").style.display = "block";
      })
      .catch(function () {
        typing.remove();
        addMsg("bot", "Connection error. Please try again.");
      });
  }

  function fmt(s) {
    return s
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(/`(.+?)`/g, '<code style="background:rgba(100,116,139,.15);padding:1px 5px;border-radius:4px">$1</code>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
      .replace(/\n/g, "<br>");
  }

  var lastRole = null;
  function row(role) {
    var msgs = $("klemly-msgs");
    var r = document.createElement("div");
    r.className = "klemly-row " + role;
    if (role === "bot") {
      var grouped = lastRole === "bot";
      r.innerHTML = '<span class="klemly-av' + (grouped ? " spacer" : "") + '">' + MARK + "</span>";
    }
    msgs.appendChild(r);
    lastRole = role;
    return r;
  }
  function scrollDown() { var m = $("klemly-msgs"); m.scrollTop = m.scrollHeight; }

  function addMsg(role, text) {
    var r = row(role);
    var bub = document.createElement("div");
    bub.className = "klemly-bub";
    bub.innerHTML = '<div class="klemly-msg ' + role + '">' + fmt(text) + '</div><div class="klemly-meta">' + nowTime() + "</div>";
    r.appendChild(bub);
    scrollDown();
    if (role === "bot" && !state.open) {
      var badge = $("klemly-badge"); if (badge) badge.style.display = "block";
    }
  }

  function addTyping() {
    var r = row("bot");
    lastRole = null; // so the next real bot msg shows its avatar
    var bub = document.createElement("div");
    bub.className = "klemly-bub";
    bub.innerHTML = '<div class="klemly-msg bot"><div class="klemly-typing"><div class="klemly-dot"></div><div class="klemly-dot"></div><div class="klemly-dot"></div></div></div>';
    r.appendChild(bub);
    scrollDown();
    return r;
  }

  function showChips() {
    if (!SUGG || !SUGG.length) return;
    var msgs = $("klemly-msgs");
    var wrap = document.createElement("div");
    wrap.id = "klemly-chips";
    SUGG.forEach(function (s) {
      var b = document.createElement("button");
      b.className = "klemly-chip";
      b.type = "button";
      b.textContent = s;
      b.addEventListener("click", function () { sendText(s); });
      wrap.appendChild(b);
    });
    msgs.appendChild(wrap);
    scrollDown();
  }
  function removeChips() { var c = $("klemly-chips"); if (c) c.remove(); }

  // Proactive greeting teaser near the launcher
  var teaser = null;
  function showTeaser() {
    if (state.open) return;
    try { if (localStorage.getItem("klemly_teaser_dismissed")) return; } catch (_) {}
    teaser = document.createElement("div");
    teaser.id = "klemly-teaser";
    teaser.innerHTML = '<span class="klemly-av">' + MARK + '</span><div class="kt-body"></div><button class="kt-x" aria-label="Dismiss">&times;</button>';
    teaser.querySelector(".kt-body").textContent = (state.config.greeting || L.greet);
    document.body.appendChild(teaser);
    requestAnimationFrame(function () { teaser.classList.add("show"); });
    function openFromTeaser(e) { if (e.target.classList.contains("kt-x")) return; dismissTeaser(true); toggle(); }
    teaser.addEventListener("click", openFromTeaser);
    teaser.querySelector(".kt-x").addEventListener("click", function (e) { e.stopPropagation(); dismissTeaser(true); });
  }
  function dismissTeaser(persist) {
    if (teaser) {
      var t = teaser; teaser = null;
      t.classList.remove("show");
      setTimeout(function () { if (t && t.parentNode) t.parentNode.removeChild(t); }, 280);
    }
    if (persist) { try { localStorage.setItem("klemly_teaser_dismissed", "1"); } catch (_) {} }
  }
  setTimeout(showTeaser, 3000);
})();
