(function () {
  "use strict";
  var script = document.currentScript || document.querySelector("script[data-key]");
  if (!script) return;
  var API_KEY  = script.getAttribute("data-key");
  var API_BASE = script.getAttribute("data-api") || (script.src ? new URL(script.src).origin : "");
  var THEME    = script.getAttribute("data-theme") || "blue";
  if (!API_KEY) { console.warn("[Klemly] data-key missing"); return; }

  var THEMES = {
    blue:   { p: "#2563eb", t: "#fff", b: "#eff6ff" },
    green:  { p: "#16a34a", t: "#fff", b: "#f0fdf4" },
    orange: { p: "#ea580c", t: "#fff", b: "#fff7ed" },
    dark:   { p: "#1e293b", t: "#fff", b: "#f8fafc" },
    pink:   { p: "#db2777", t: "#fff", b: "#fdf2f8" },
    teal:   { p: "#0d9488", t: "#fff", b: "#f0fdfa" },
    purple: { p: "#7c3aed", t: "#fff", b: "#f5f3ff" },
    red:    { p: "#dc2626", t: "#fff", b: "#fef2f2" },
    yellow: { p: "#d97706", t: "#fff", b: "#fffbeb" },
    slate:  { p: "#475569", t: "#fff", b: "#f8fafc" }
  };
  var T = THEMES[THEME] || THEMES.blue;

  var I18N = {
    en: { greet:"Hi there!",  ph:"Type a message...",      name:"Your name",     email:"Your email",     start:"Start chatting",  before:"Before we start",  powered:"Powered by Klemly",      esc:"A human agent has been notified and will respond shortly." },
    es: { greet:"¡Hola!",     ph:"Escribe un mensaje...",  name:"Tu nombre",     email:"Tu correo",      start:"Iniciar",         before:"Antes de comenzar", powered:"Con tecnología de Klemly", esc:"Un agente humano ha sido notificado." },
    de: { greet:"Hallo!",     ph:"Nachricht eingeben...",  name:"Ihr Name",      email:"Ihre E-Mail",    start:"Chat starten",    before:"Bevor wir beginnen", powered:"Powered by Klemly",      esc:"Ein menschlicher Agent wurde benachrichtigt." },
    fr: { greet:"Bonjour!",   ph:"Tapez un message...",    name:"Votre nom",     email:"Votre email",    start:"Démarrer",        before:"Avant de commencer", powered:"Propulsé par Klemly",     esc:"Un agent humain a été notifié." },
    sv: { greet:"Hej!",       ph:"Skriv ett meddelande...",name:"Ditt namn",     email:"Din e-post",     start:"Starta chatt",    before:"Innan vi börjar",    powered:"Drivs av Klemly",         esc:"En människa har meddelats." },
    ja: { greet:"こんにちは!", ph:"メッセージを入力...",   name:"お名前",        email:"メールアドレス", start:"開始",            before:"開始前に",           powered:"Klemly提供",              esc:"担当者に通知しました。" },
    pt: { greet:"Olá!",       ph:"Digite uma mensagem...", name:"Seu nome",      email:"Seu email",      start:"Iniciar",         before:"Antes de começar",   powered:"Por Klemly",              esc:"Um agente foi notificado." },
    it: { greet:"Ciao!",      ph:"Scrivi un messaggio...", name:"Il tuo nome",   email:"La tua email",   start:"Inizia chat",     before:"Prima di iniziare",  powered:"Offerto da Klemly",       esc:"Un agente è stato avvisato." },
    nl: { greet:"Hallo!",     ph:"Typ een bericht...",     name:"Je naam",       email:"Je e-mail",      start:"Chat starten",    before:"Voordat we beginnen", powered:"Mogelijk gemaakt door Klemly", esc:"Een medewerker is op de hoogte gesteld." },
    pl: { greet:"Cześć!",     ph:"Napisz wiadomość...",    name:"Twoje imię",    email:"Twój e-mail",    start:"Rozpocznij czat", before:"Zanim zaczniemy",    powered:"Działa dzięki Klemly",   esc:"Konsultant został powiadomiony." },
    ko: { greet:"안녕하세요!", ph:"메시지 입력...",         name:"이름",          email:"이메일",         start:"시작",            before:"시작하기 전에",      powered:"Klemly 제공",             esc:"담당자에게 알렸습니다." },
    zh: { greet:"你好!",      ph:"输入消息...",            name:"姓名",          email:"邮箱",           start:"开始",            before:"开始前",             powered:"由 Klemly 提供",          esc:"已通知人工客服。" },
    ar: { greet:"مرحبا!",     ph:"اكتب رسالة...",          name:"اسمك",          email:"بريدك",         start:"ابدأ",           before:"قبل أن نبدأ",        powered:"مدعوم من Klemly",         esc:"تم إخطار وكيل بشري." }
  };
  function detectLang() {
    var l = (navigator.language || "en").split("-")[0].toLowerCase();
    return I18N[l] ? l : "en";
  }
  var lang = detectLang();
  var L = I18N[lang];

  // visitorId — try localStorage, fall back to in-memory session id (Safari ITP, private mode).
  function makeVisitorId() {
    return "v_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
  function getVisitorId() {
    try {
      var k = "klemly_vid", v = localStorage.getItem(k);
      if (!v) { v = makeVisitorId(); localStorage.setItem(k, v); }
      return v;
    } catch (_) {
      return makeVisitorId();
    }
  }

  var state = {
    open: false, convId: null, leadDone: false, leadName: "", leadEmail: "",
    visitorId: getVisitorId(),
    config: { botName: "AI Assistant", requireLead: true, greeting: L.greet, removeBrand: false }
  };

  var CSS =
    "#klemly-fab{position:fixed;bottom:24px;right:24px;width:60px;height:60px;border-radius:50%;background:" + T.p + ";border:0;cursor:pointer;box-shadow:0 6px 24px rgba(0,0,0,.18);display:flex;align-items:center;justify-content:center;z-index:99998;transition:transform .2s;font-family:system-ui,sans-serif}" +
    "#klemly-fab:hover{transform:scale(1.08)}" +
    "#klemly-fab svg{fill:" + T.t + "}" +
    "#klemly-badge{position:absolute;top:-2px;right:-2px;background:#ef4444;color:#fff;border-radius:999px;font-size:11px;font-weight:700;padding:2px 6px;display:none}" +
    "#klemly-win{position:fixed;bottom:96px;right:24px;width:380px;max-height:600px;background:#fff;border-radius:16px;box-shadow:0 12px 48px rgba(0,0,0,.2);display:flex;flex-direction:column;z-index:99999;overflow:hidden;transform:scale(.92) translateY(16px);opacity:0;pointer-events:none;transition:all .25s cubic-bezier(.34,1.56,.64,1);font-family:system-ui,-apple-system,sans-serif}" +
    "#klemly-win.open{transform:scale(1) translateY(0);opacity:1;pointer-events:all}" +
    "#klemly-head{background:" + T.p + ";padding:18px;color:" + T.t + ";display:flex;align-items:center;justify-content:space-between}" +
    "#klemly-id{display:flex;align-items:center;gap:10px}" +
    "#klemly-ava{width:34px;height:34px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 3px rgba(0,0,0,.18);flex-shrink:0}" +
    "#klemly-ava svg{width:22px;height:22px;display:block}" +
    "#klemly-head h3{margin:0;font-size:15px;font-weight:600}" +
    "#klemly-head .status{margin-top:2px;font-size:12px;opacity:.85;display:flex;align-items:center;gap:6px}" +
    "#klemly-head .dot{width:8px;height:8px;background:#22c55e;border-radius:50%}" +
    "#klemly-x{background:rgba(255,255,255,.2);border:0;color:" + T.t + ";cursor:pointer;border-radius:50%;width:30px;height:30px;font-size:18px;line-height:1}" +
    "#klemly-msgs{flex:1;overflow-y:auto;padding:16px;background:" + T.b + ";display:flex;flex-direction:column;gap:10px;min-height:240px;max-height:380px}" +
    ".klemly-msg{max-width:82%;padding:10px 14px;border-radius:14px;font-size:14px;line-height:1.5;word-break:break-word}" +
    ".klemly-msg.bot{background:#fff;color:#1e293b;align-self:flex-start;border-bottom-left-radius:4px;box-shadow:0 1px 3px rgba(0,0,0,.08)}" +
    ".klemly-msg.user{background:" + T.p + ";color:" + T.t + ";align-self:flex-end;border-bottom-right-radius:4px}" +
    ".klemly-msg.bot strong{color:#0f172a}" +
    ".klemly-typing{display:inline-flex;gap:4px;align-items:center;padding:4px 0}" +
    ".klemly-dot{width:7px;height:7px;background:#94a3b8;border-radius:50%;animation:klemly-b 1s infinite}" +
    ".klemly-dot:nth-child(2){animation-delay:.15s}.klemly-dot:nth-child(3){animation-delay:.3s}" +
    "@keyframes klemly-b{0%,60%,100%{transform:translateY(0);opacity:.5}30%{transform:translateY(-6px);opacity:1}}" +
    "#klemly-lead{padding:24px;background:#fff;display:flex;flex-direction:column;gap:12px}" +
    "#klemly-lead h4{margin:0;font-size:16px;color:#0f172a;font-weight:600}" +
    "#klemly-lead p{margin:0 0 4px;font-size:13px;color:#64748b}" +
    ".klemly-in{border:1.5px solid #e2e8f0;border-radius:8px;padding:10px 12px;font-size:14px;outline:0;font-family:inherit;transition:border-color .15s}" +
    ".klemly-in:focus{border-color:" + T.p + "}" +
    "#klemly-lead-btn{background:" + T.p + ";color:" + T.t + ";border:0;border-radius:8px;padding:11px;font-size:14px;font-weight:600;cursor:pointer;margin-top:6px}" +
    "#klemly-foot{display:flex;gap:8px;padding:12px;border-top:1px solid #f1f5f9;background:#fff}" +
    "#klemly-input{flex:1;border:1.5px solid #e2e8f0;border-radius:8px;padding:10px 12px;font-size:14px;outline:0;resize:none;font-family:inherit;min-height:40px;max-height:120px}" +
    "#klemly-input:focus{border-color:" + T.p + "}" +
    "#klemly-send{background:" + T.p + ";color:" + T.t + ";border:0;border-radius:8px;padding:0 14px;cursor:pointer;display:flex;align-items:center;justify-content:center}" +
    "#klemly-send:hover{opacity:.9}" +
    "#klemly-brand{text-align:center;font-size:11px;color:#94a3b8;padding:6px;background:#fff}" +
    "#klemly-brand a{color:#94a3b8;text-decoration:none}" +
    "#klemly-esc{background:#fef3c7;border-top:1px solid #fde68a;padding:10px 14px;font-size:12px;color:#92400e;text-align:center}" +
    "@media(max-width:480px){#klemly-win{width:calc(100vw - 24px);right:12px;bottom:88px;max-height:75vh}}";

  var style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);

  var fab = document.createElement("button");
  fab.id = "klemly-fab";
  fab.setAttribute("aria-label", "Open chat");
  fab.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg><span id="klemly-badge">1</span>';
  document.body.appendChild(fab);

  var win = document.createElement("div");
  win.id = "klemly-win";
  win.innerHTML =
    '<div id="klemly-head"><div id="klemly-id"><span id="klemly-ava"><svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="klemly-kg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2563eb"/><stop offset="1" stop-color="#7c3aed"/></linearGradient></defs><path fill="url(#klemly-kg)" d="M104 48h304c30.928 0 56 25.072 56 56v208c0 30.928-25.072 56-56 56H214.6l-88.2 79.4c-10.3 9.3-26.8 2-26.8-11.9V368h-.6c-30.928 0-56-25.072-56-56V104c0-30.928 25.072-56 56-56z"/><path fill="#fff" d="M178 132h45v68l62-68h56l-74.5 81L344 294h-58l-47-64-16 17.5V294h-45z"/></svg></span><div><h3 id="klemly-bot-name">Assistant</h3><div class="status"><span class="dot"></span><span>Online</span></div></div></div><button id="klemly-x" aria-label="Close">&times;</button></div>' +
    '<div id="klemly-msgs"></div>' +
    '<div id="klemly-esc" style="display:none">' + L.esc + '</div>' +
    '<div id="klemly-lead"><h4>' + L.before + '</h4><p>We would love to know who we are chatting with.</p>' +
    '<input class="klemly-in" id="klemly-lead-name" type="text" placeholder="' + L.name + '">' +
    '<input class="klemly-in" id="klemly-lead-email" type="email" placeholder="' + L.email + ' *">' +
    '<button id="klemly-lead-btn">' + L.start + '</button></div>' +
    '<div id="klemly-foot" style="display:none"><textarea id="klemly-input" rows="1" placeholder="' + L.ph + '"></textarea><button id="klemly-send" aria-label="Send"><svg width="18" height="18" viewBox="0 0 24 24" fill="' + T.t + '"><path d="M2 21l21-9L2 3v7l15 2-15 2v7z"/></svg></button></div>' +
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
        if (!cfg.requireLead) {
          state.leadDone = true;
          $("klemly-lead").style.display = "none";
          $("klemly-foot").style.display = "flex";
        }
      })
      .catch(function () {});
  }

  function toggle() {
    state.open = !state.open;
    win.classList.toggle("open", state.open);
    $("klemly-badge").style.display = "none";
    if (state.open && $("klemly-msgs").children.length === 0) {
      addMsg("bot", state.config.greeting || L.greet);
    }
    if (state.open && state.leadDone) setTimeout(function () { $("klemly-input").focus(); }, 250);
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
  });

  $("klemly-send").addEventListener("click", send);
  $("klemly-input").addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  });
  $("klemly-input").addEventListener("input", function () {
    this.style.height = "auto";
    this.style.height = Math.min(this.scrollHeight, 120) + "px";
  });

  function send() {
    var text = $("klemly-input").value.trim();
    if (!text) return;
    if (text.length > 4000) { addMsg("bot", "Message too long (4000 char max)."); return; }
    $("klemly-input").value = "";
    $("klemly-input").style.height = "auto";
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
      .replace(/`(.+?)`/g, '<code style="background:#f1f5f9;padding:1px 5px;border-radius:4px">$1</code>')
      .replace(/\n/g, "<br>");
  }

  function addMsg(role, text) {
    var msgs = $("klemly-msgs");
    var el = document.createElement("div");
    el.className = "klemly-msg " + role;
    el.innerHTML = fmt(text);
    msgs.appendChild(el);
    msgs.scrollTop = msgs.scrollHeight;
    if (role === "bot" && !state.open) {
      $("klemly-badge").style.display = "block";
    }
  }

  function addTyping() {
    var msgs = $("klemly-msgs");
    var el = document.createElement("div");
    el.className = "klemly-msg bot";
    el.innerHTML = '<div class="klemly-typing"><div class="klemly-dot"></div><div class="klemly-dot"></div><div class="klemly-dot"></div></div>';
    msgs.appendChild(el);
    msgs.scrollTop = msgs.scrollHeight;
    return el;
  }
})();
