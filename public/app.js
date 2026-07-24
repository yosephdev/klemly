(function () {
  "use strict";
  var API = "/api";
  var BRAND = "Klemly";
  var BRAND_ACCENT_SPLIT = ["Klem", "ly"]; // visual accent split; keep both halves in one var
  var STORAGE_TOKEN = "klemly_token";
  var STORAGE_USER  = "klemly_user";

  var token = localStorage.getItem(STORAGE_TOKEN);
  var user  = JSON.parse(localStorage.getItem(STORAGE_USER) || "null");

  function h(tag, attrs, children) {
    var el = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === "class") el.className = attrs[k];
      else if (k === "html") el.innerHTML = attrs[k];
      else if (k.indexOf("on") === 0) el.addEventListener(k.slice(2), attrs[k]);
      else el.setAttribute(k, attrs[k]);
    }
    (children || []).forEach(function (c) {
      if (c == null) return;
      el.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return el;
  }

  function brandHeading() {
    return [BRAND_ACCENT_SPLIT[0], h("span", { class: "brand-accent" }, [BRAND_ACCENT_SPLIT[1]])];
  }
  function brandSidebar() {
    return [
      brandMark("brand-mark-sm"),
      h("span", { class: "brand-word" }, [BRAND_ACCENT_SPLIT[0], h("span", { class: "accent" }, [BRAND_ACCENT_SPLIT[1]])])
    ];
  }
  function brandMark(cls) {
    return h("img", { src: "/favicon.svg", alt: "", width: "28", height: "28", class: cls || "brand-mark" });
  }

  function toast(msg, kind) {
    var t = h("div", { class: "toast" }, [msg]);
    if (kind === "err") t.style.background = "#dc2626";
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2800);
  }

  // ===== Modal helper (replaces prompt/confirm) =====
  function openModal(opts) {
    // opts: { title, body (DOM/string), fields:[{label,type,placeholder,id}], onConfirm(values), confirmLabel, danger }
    return new Promise(function (resolve) {
      var inputs = {};
      var fieldEls = (opts.fields || []).map(function (f) {
        var inp = h("input", { type: f.type || "text", placeholder: f.placeholder || "", class: "input" });
        if (f.value != null) inp.value = f.value;
        inputs[f.id] = inp;
        return h("div", { class: "field" }, [h("label", null, [f.label]), inp]);
      });

      var mask = h("div", { class: "modal-mask" });
      var modal = h("div", { class: "modal" }, [
        h("h2", null, [opts.title]),
        opts.body ? h("p", null, [opts.body]) : null,
      ].concat(fieldEls).concat([
        h("div", { class: "actions" }, [
          h("button", {
            class: "btn btn-ghost",
            onclick: function () { close(false); }
          }, ["Cancel"]),
          h("button", {
            class: "btn" + (opts.danger ? " btn-danger" : ""),
            onclick: function () {
              var vals = {};
              for (var k in inputs) vals[k] = inputs[k].value.trim();
              close(vals);
            }
          }, [opts.confirmLabel || "Confirm"])
        ])
      ]));
      mask.appendChild(modal);
      mask.addEventListener("click", function (e) { if (e.target === mask) close(false); });
      document.body.appendChild(mask);
      var firstInput = mask.querySelector("input,textarea");
      if (firstInput) setTimeout(function () { firstInput.focus(); }, 50);

      function close(result) { mask.remove(); resolve(result); }
    });
  }

  function api(path, opts) {
    opts = opts || {};
    var headers = opts.headers || {};
    if (token) headers["Authorization"] = "Bearer " + token;
    if (opts.body && !(opts.body instanceof FormData)) {
      headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(opts.body);
    }
    return fetch(API + path, Object.assign({}, opts, { headers: headers })).then(function (r) {
      return r.json().then(function (data) {
        if (!r.ok) throw new Error(data.error || "Request failed");
        return data;
      });
    });
  }

  // ===== Routing =====
  var view = "dashboard";
  var routeArg = null;

  function navigate(v, arg) {
    view = v; routeArg = arg;
    location.hash = "#" + v + (arg ? "/" + arg : "");
    render();
  }

  window.addEventListener("hashchange", function () {
    var hash = location.hash.slice(1) || "dashboard";
    var parts = hash.split("/");
    view = parts[0]; routeArg = parts[1] || null;
    render();
  });

  // ===== Auth =====
  function renderAuth(mode) {
    var app = document.getElementById("app");
    app.innerHTML = "";
    var isSignup = mode === "signup";

    var err = h("div", { class: "err" });
    var nameI  = h("input", { type: "text", placeholder: "Your name" });
    var emailI = h("input", { type: "email", placeholder: "you@company.com" });
    var passI  = h("input", { type: "password", placeholder: "8+ characters" });

    var btn = h("button", { class: "btn btn-block", onclick: function () {
      err.classList.remove("show");
      var body = { email: emailI.value.trim(), password: passI.value };
      if (isSignup) body.name = nameI.value.trim();
      api("/auth/" + (isSignup ? "register" : "login"), { method: "POST", body: body })
        .then(function (data) {
          token = data.token; user = data.user;
          localStorage.setItem(STORAGE_TOKEN, token);
          localStorage.setItem(STORAGE_USER, JSON.stringify(user));
          navigate("dashboard");
        })
        .catch(function (e) { err.textContent = e.message; err.classList.add("show"); });
    } }, [isSignup ? "Create account" : "Log in"]);

    var logoLockup = h("div", { class: "auth-logo" }, [brandMark("auth-mark")].concat(brandHeading()));

    var card = h("div", { class: "auth-card" }, [
      logoLockup,
      h("h1", null, [isSignup ? "Create your account" : "Welcome back"]),
      h("p", null, [isSignup ? "Free forever for 100 chats / month." : "Sign in to your dashboard."]),
      err,
      isSignup ? h("div", { class: "field" }, [h("label", null, ["Name"]), nameI]) : null,
      h("div", { class: "field" }, [h("label", null, ["Email"]), emailI]),
      h("div", { class: "field" }, [h("label", null, ["Password"]), passI]),
      btn,
      h("p", { class: "swap" }, [
        isSignup ? "Already have an account? " : "No account yet? ",
        h("a", { href: "#" + (isSignup ? "login" : "signup"), onclick: function (e) { e.preventDefault(); navigate(isSignup ? "login" : "signup"); } }, [isSignup ? "Log in" : "Sign up free"])
      ])
    ]);

    app.appendChild(h("div", { class: "auth-wrap" }, [card]));
  }

  // ===== Layout =====
  function layout(content, active) {
    var nav = h("div", { class: "sidebar" }, [
      h("div", { class: "brand" }, brandSidebar()),
      h("nav", null, [
        navLink("dashboard", "Dashboard", active),
        navLink("insights",  "Insights",  active),
        navLink("websites",  "Sites",  active),
        navLink("training",  "Train",  active),
        navLink("convos",    "Inbox", active),
        navLink("leads",     "Leads",     active),
        navLink("settings",  "Settings", active),
        h("a", { href: "#", onclick: function (e) { e.preventDefault(); logout(); } }, ["Log out"])
      ]),
      h("div", { class: "bot-tag" }, [
        h("div", { class: "plan" }, [(user.plan || "free").toUpperCase() + " plan"]),
        h("div", null, [user.email])
      ])
    ]);
    return h("div", { class: "layout" }, [nav, h("div", { class: "main" }, [content])]);
  }

  function navLink(slug, label, active) {
    return h("a", {
      href: "#" + slug,
      class: active === slug ? "active" : "",
      onclick: function (e) { e.preventDefault(); navigate(slug); }
    }, [label]);
  }

  function logout() {
    localStorage.removeItem(STORAGE_TOKEN);
    localStorage.removeItem(STORAGE_USER);
    token = null; user = null;
    navigate("login");
  }

  // ===== Pages =====
  function pageDashboard() {
    var statsBox = h("div", { class: "grid-stats" });
    var usageBox = h("div", { class: "card usage-card" }, [h("h2", null, ["Usage this month"]), h("div", null, ["Loading usage..."])]);
    var gapsBox = h("div", { class: "card" }, [h("h2", null, ["Knowledge gaps"]), h("div", null, ["Loading gaps..."])]);
    var setupBox = h("div", { class: "card setup-card" }, [
      h("h2", null, ["Launch checklist"]),
      h("div", null, ["Loading setup status..."])
    ]);
    var recent   = h("div", { class: "card" }, [h("h2", null, ["Recent conversations"]), h("div", null, ["Loading..."])]);

    Promise.all([api("/conversations/stats"), api("/conversations?page=1"), api("/websites"), api("/insights/usage"), api("/insights/knowledge-gaps?limit=5")]).then(function (r) {
      var s = r[0], convos = r[1], sites = r[2], usage = r[3], gaps = r[4];
      statsBox.innerHTML = "";
      [
        ["Total conversations", s.total || 0],
        ["Sessions this month", (s.sessions_this_month || 0) + " / " + planLimit()],
        ["Avg sentiment",       sentimentText(s.avgSentiment)],
        ["Leads captured",      s.leads || 0],
        ["Needs attention",     s.escalated || 0]
      ].forEach(function (st) {
        statsBox.appendChild(h("div", { class: "stat" }, [
          h("div", { class: "label" }, [st[0]]),
          h("div", { class: "value" }, [String(st[1])])
        ]));
      });

      recent.innerHTML = "";
      recent.appendChild(h("h2", null, ["Recent conversations"]));
      if (!convos.length) recent.appendChild(h("div", { class: "empty" }, [h("div", { class: "emoji" }, ["💬"]), "No chats yet. Add a website to get started."]));
      else recent.appendChild(renderConvoTable(convos.slice(0, 8)));

      renderSetupChecklist(setupBox, sites, convos.length);
      renderUsageCard(usageBox, usage);
      renderGapPreview(gapsBox, gaps);
    }).catch(function (e) { toast(e.message, "err"); });

    return layout(h("div", null, [
      h("div", { class: "page-head" }, [h("div", null, [h("h1", null, ["Hi " + user.name.split(" ")[0] + " 👋"]), h("p", null, ["Here is what is happening across your sites."])])]),
      statsBox,
      h("div", { class: "dashboard-two" }, [usageBox, gapsBox]),
      setupBox,
      recent
    ]), "dashboard");
  }

  function renderUsageCard(box, usage) {
    box.innerHTML = "";
    var pct = usage.percent || 0;
    box.appendChild(h("div", { class: "card-headline" }, [
      h("div", null, [
        h("h2", null, ["Usage this month"]),
        h("p", null, [usage.used + " of " + usage.limit + " chat sessions used"])
      ]),
      h("strong", null, [pct + "%"])
    ]));
    box.appendChild(h("div", { class: "meter", "aria-label": "Monthly usage" }, [
      h("span", { style: "width:" + pct + "%" })
    ]));
    box.appendChild(h("div", { class: "usage-meta" }, [
      h("span", null, [usage.remaining + " remaining"]),
      h("span", null, ["Projected " + usage.projected + " this month"]),
      h("span", null, [usage.days_remaining + " days left"])
    ]));
    if (usage.projected > usage.limit) {
      box.appendChild(h("div", { class: "notice warn" }, ["Projected to pass the plan limit. Upgrade before traffic gets clipped."]));
    }
  }

  function renderGapPreview(box, gaps) {
    box.innerHTML = "";
    box.appendChild(h("div", { class: "card-headline" }, [
      h("div", null, [
        h("h2", null, ["Knowledge gaps"]),
        h("p", null, ["Unanswered questions that should become training content."])
      ]),
      h("button", { class: "btn btn-outline btn-sm", onclick: function () { navigate("insights"); } }, ["Open"])
    ]));
    if (!gaps.length) {
      box.appendChild(h("div", { class: "empty compact" }, ["No open gaps yet. Escalations will appear here."]));
      return;
    }
    box.appendChild(h("div", { class: "gap-list" }, gaps.map(renderGapItem)));
  }

  function renderGapItem(g) {
    return h("div", { class: "gap-item" }, [
      h("div", null, [
        h("div", { class: "gap-question" }, [g.question]),
        h("div", { class: "gap-meta" }, [
          g.website_name + " · " + new Date(g.created_at * 1000).toLocaleString()
        ]),
        g.suggested_content ? h("div", { class: "gap-suggestion" }, [g.suggested_content]) : null
      ]),
      h("button", { class: "btn btn-ghost btn-sm", onclick: function () {
        api("/insights/knowledge-gaps/" + g.id, { method: "PATCH", body: { status: "resolved" } })
          .then(function () { toast("Marked resolved"); navigate("insights"); })
          .catch(function (e) { toast(e.message, "err"); });
      } }, ["Resolve"])
    ]);
  }

  function pageInsights() {
    var usageBox = h("div", { class: "card usage-card" }, [h("h2", null, ["Usage this month"]), h("div", null, ["Loading..."])]);
    var gapsBox = h("div", { class: "card" }, [h("h2", null, ["Knowledge gaps"]), h("div", null, ["Loading..."])]);

    Promise.all([api("/insights/usage"), api("/insights/knowledge-gaps?limit=50")]).then(function (r) {
      renderUsageCard(usageBox, r[0]);
      gapsBox.innerHTML = "";
      gapsBox.appendChild(h("div", { class: "card-headline" }, [
        h("div", null, [
          h("h2", null, ["Knowledge gaps report"]),
          h("p", null, ["Questions Klemly escalated because the answer was missing or uncertain."])
        ]),
        h("button", { class: "btn btn-outline btn-sm", onclick: function () { navigate("training"); } }, ["Add training"])
      ]));
      if (!r[1].length) gapsBox.appendChild(h("div", { class: "empty compact" }, ["No open gaps. When the AI says it needs a human, the question will appear here."]));
      else gapsBox.appendChild(h("div", { class: "gap-list wide" }, r[1].map(renderGapItem)));
    }).catch(function (e) { toast(e.message, "err"); });

    var compete = h("div", { class: "card" }, [
      h("h2", null, ["How Klemly wins"]),
      h("div", { class: "strategy-grid" }, [
        strategyItem("Against credit-based bots", "Show plain session usage and clear upgrade timing instead of hiding value behind AI credits."),
        strategyItem("Against bigger suites", "Stay focused on grounded answers, honest escalation, and fast setup instead of building a bloated inbox suite."),
        strategyItem("Against pay-per-resolution", "Make failed answers useful by turning them into training gaps, not billable events."),
        strategyItem("Against generic widgets", "Let teams set tone and language per site so replies sound intentional on day one.")
      ])
    ]);

    return layout(h("div", null, [
      h("div", { class: "page-head" }, [h("div", null, [h("h1", null, ["Insights"]), h("p", null, ["Usage, unanswered questions, and the loops that make the assistant sharper."])])]),
      usageBox,
      gapsBox,
      compete
    ]), "insights");
  }

  function strategyItem(title, body) {
    return h("div", { class: "strategy-item" }, [
      h("h3", null, [title]),
      h("p", null, [body])
    ]);
  }

  function renderSetupChecklist(box, sites, convoCount) {
    var firstSite = sites[0];
    var hasWebsite = sites.length > 0;

    if (!hasWebsite) {
      fillSetupChecklist(box, [
        setupStep(true, "Create your first website", "Give Klemly a site name and domain so it can create a widget key.", "Add website", function () { navigate("websites"); }),
        setupStep(false, "Train the AI", "Add a URL, PDF, or plain text so answers stay grounded in your content.", "Open training", function () { navigate("training"); }),
        setupStep(false, "Install the widget", "Paste one script tag before </body> on your website.", "Get embed code", function () { navigate("websites"); }),
        setupStep(convoCount > 0, "Review conversations", "Watch leads, sentiment, and handoff requests as chats come in.", "View inbox", function () { navigate("convos"); })
      ]);
      return;
    }

    api("/training/" + firstSite.id + "/sources").then(function (sources) {
      var trainedChunks = sources.reduce(function (sum, row) { return sum + (row.chunks || 0); }, 0);
      var embed = '<script src="' + location.origin + '/widget/klemly.js" data-key="' + firstSite.api_key + '" data-theme="' + (firstSite.widget_config.theme || "blue") + '"><\/script>';
      fillSetupChecklist(box, [
        setupStep(true, "Website created", firstSite.name + " is ready for its own widget and knowledge base.", "Manage", function () { navigate("websites"); }),
        setupStep(trainedChunks > 0, "Train the AI", trainedChunks ? trainedChunks + " content chunks indexed." : "Add a URL, PDF, or plain text before sending real visitors.", "Train now", function () { navigate("training"); }),
        setupStep(trainedChunks > 0, "Install the widget", "Copy the script tag and paste it before </body> on " + firstSite.domain + ".", "Copy embed", function () {
          navigator.clipboard.writeText(embed);
          toast("Embed code copied");
        }),
        setupStep(convoCount > 0, "Review conversations", convoCount ? convoCount + " conversation" + (convoCount === 1 ? "" : "s") + " captured." : "Your inbox will light up once the widget is live.", "View inbox", function () { navigate("convos"); })
      ]);
    }).catch(function () {
      fillSetupChecklist(box, [
        setupStep(true, "Website created", firstSite.name + " is ready.", "Manage", function () { navigate("websites"); }),
        setupStep(false, "Train the AI", "Add your first source so answers stay grounded.", "Open training", function () { navigate("training"); }),
        setupStep(false, "Install the widget", "Copy the embed code from Websites.", "Get embed code", function () { navigate("websites"); }),
        setupStep(convoCount > 0, "Review conversations", "Watch leads, sentiment, and handoff requests.", "View inbox", function () { navigate("convos"); })
      ]);
    });
  }

  function fillSetupChecklist(box, steps) {
    box.innerHTML = "";
    box.appendChild(h("div", { class: "setup-head" }, [
      h("div", null, [
        h("h2", null, ["Launch checklist"]),
        h("p", null, ["A guided path from empty account to a live, trained support widget."])
      ]),
      h("button", { class: "btn btn-outline btn-sm", onclick: function () { navigate("websites"); } }, ["Manage sites"])
    ]));
    box.appendChild(h("div", { class: "setup-steps" }, steps));
  }

  function setupStep(done, title, body, actionLabel, action) {
    return h("div", { class: "setup-step" + (done ? " done" : "") }, [
      h("div", { class: "setup-check" }, [done ? "✓" : ""]),
      h("div", { class: "setup-copy" }, [
        h("h3", null, [title]),
        h("p", null, [body])
      ]),
      h("button", { class: "btn btn-ghost btn-sm", onclick: action }, [actionLabel])
    ]);
  }

  function planLimit() {
    return { free: 100, pro: 2000, business: 10000 }[user.plan] || 100;
  }
  function sentimentText(s) {
    s = Math.round(s || 50);
    if (s >= 70) return s + " 😤";
    if (s >= 40) return s + " 😐";
    return s + " 😊";
  }

  function pageWebsites() {
    var list = h("div", null, ["Loading..."]);
    var addBtn = h("button", { class: "btn", onclick: showAddSite }, ["+ New website"]);

    function load() {
      api("/websites").then(function (sites) {
        list.innerHTML = "";
        if (!sites.length) {
          list.appendChild(h("div", { class: "empty" }, [h("div", { class: "emoji" }, ["🌐"]), "No websites yet. Add your first one."]));
          return;
        }
        sites.forEach(function (s) {
          var embed = '<script src="' + location.origin + '/widget/klemly.js" data-key="' + s.api_key + '" data-theme="' + (s.widget_config.theme || "blue") + '"><\/script>';
          list.appendChild(h("div", { class: "card" }, [
            h("div", { style: "display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:14px" }, [
              h("div", null, [
                h("h2", { style: "margin-bottom:4px" }, [s.name]),
                h("div", { style: "font-size:13px;color:var(--muted)" }, [s.domain])
              ]),
              h("div", { style: "display:flex;gap:8px" }, [
                h("button", { class: "btn btn-outline btn-sm", onclick: function () { navigate("editsite", s.id); } }, ["Customize"]),
                h("button", { class: "btn btn-ghost btn-sm", onclick: function () { navigate("training"); } }, ["Train"]),
                h("button", { class: "btn btn-danger btn-sm", onclick: function () { delSite(s); } }, ["Delete"])
              ])
            ]),
            h("div", { class: "field" }, [h("label", null, ["Embed code (paste before </body>)"]), h("code", { class: "embed" }, [embed])]),
            h("button", { class: "btn btn-sm btn-outline", onclick: function () { navigator.clipboard.writeText(embed); toast("Copied!"); } }, ["Copy embed code"])
          ]));
        });
      });
    }

    function delSite(s) {
      openModal({
        title: "Delete " + s.name + "?",
        body: "This permanently deletes the website, its training data, all conversations, and all leads. This cannot be undone.",
        confirmLabel: "Delete website",
        danger: true,
      }).then(function (result) {
        if (!result) return;
        api("/websites/" + s.id, { method: "DELETE" }).then(function () { toast("Deleted"); load(); });
      });
    }

    function showAddSite() {
      openModal({
        title: "Add a website",
        body: "Each website gets its own widget, knowledge base, and embed code.",
        fields: [
          { id: "name",   label: "Website name",  placeholder: "Acme Inc" },
          { id: "domain", label: "Domain",        placeholder: "acme.com" },
        ],
        confirmLabel: "Create",
      }).then(function (vals) {
        if (!vals || !vals.name || !vals.domain) return;
        api("/websites", { method: "POST", body: { name: vals.name, domain: vals.domain } })
          .then(function () { toast("Website added"); load(); })
          .catch(function (e) { toast(e.message, "err"); });
      });
    }

    load();
    return layout(h("div", null, [
      h("div", { class: "page-head" }, [h("div", null, [h("h1", null, ["Websites"]), h("p", null, ["Each website gets its own widget, knowledge base, and API key."])]), addBtn]),
      list
    ]), "websites");
  }

  function pageEditSite() {
    var form = h("div", null, ["Loading..."]);
    api("/websites").then(function (sites) {
      var s = sites.filter(function (x) { return x.id === routeArg; })[0];
      if (!s) { form.innerHTML = "Not found"; return; }
      var cfg = s.widget_config;

      var themes = ["blue","green","orange","dark","pink","teal","purple","red","yellow","slate"];
      var swatchColors = { blue:"#2563eb", green:"#16a34a", orange:"#ea580c", dark:"#1e293b", pink:"#db2777", teal:"#0d9488", purple:"#7c3aed", red:"#dc2626", yellow:"#d97706", slate:"#475569" };
      var themeGrid = h("div", { class: "theme-grid" });
      themes.forEach(function (th) {
        var sw = h("div", {
          class: "theme-swatch" + (cfg.theme === th ? " sel" : ""),
          style: "background:" + swatchColors[th],
          title: th,
          onclick: function () {
            cfg.theme = th;
            Array.from(themeGrid.children).forEach(function (c) { c.classList.remove("sel"); });
            sw.classList.add("sel");
          }
        });
        themeGrid.appendChild(sw);
      });

      var botName  = h("input", { class: "input", value: cfg.botName || "AI Assistant" });
      var greeting = h("textarea", { class: "input", rows: 2 }, [cfg.greeting || "Hi! How can I help?"]);
      greeting.value = cfg.greeting || "Hi! How can I help?";
      var discount = h("input", { class: "input", placeholder: "e.g. SWITCH20" });
      discount.value = cfg.discountCode || "";
      var toneOptions = [
        ["friendly", "Friendly and helpful"],
        ["professional", "Professional"],
        ["casual", "Casual"],
        ["concise", "Concise"],
        ["formal", "Formal"]
      ];
      var tone = h("select", { class: "input" }, toneOptions.map(function (o) {
        return h("option", { value: o[0] }, [o[1]]);
      }));
      tone.value = cfg.tone || "friendly";
      var languageOptions = [
        ["auto", "Auto-detect visitor language"],
        ["en", "English"],
        ["es", "Spanish"],
        ["de", "German"],
        ["fr", "French"],
        ["pt", "Portuguese"],
        ["it", "Italian"],
        ["nl", "Dutch"],
        ["ja", "Japanese"],
        ["zh", "Chinese"],
        ["ko", "Korean"],
        ["ar", "Arabic"],
        ["sv", "Swedish"],
        ["pl", "Polish"],
        ["ru", "Russian"]
      ];
      var languagePreference = h("select", { class: "input" }, languageOptions.map(function (o) {
        return h("option", { value: o[0] }, [o[1]]);
      }));
      languagePreference.value = cfg.languagePreference || "auto";
      var tonePreview = h("div", { class: "tone-preview" });
      var slackWebhook = h("input", { class: "input", placeholder: "https://hooks.slack.com/services/..." });
      slackWebhook.value = cfg.slackWebhookUrl || "";
      var discordWebhook = h("input", { class: "input", placeholder: "https://discord.com/api/webhooks/..." });
      discordWebhook.value = cfg.discordWebhookUrl || "";
      var emailNotifications = h("input", { type: "checkbox" });
      emailNotifications.checked = cfg.emailNotifications !== false;
      var requireLead = h("input", { type: "checkbox" });
      requireLead.checked = cfg.requireLead !== false;
      var removeBrand = h("input", { type: "checkbox" });
      removeBrand.checked = !!cfg.removeBrand;
      removeBrand.disabled = user.plan !== "business";

      function updateTonePreview() {
        var samples = {
          friendly: "Absolutely - here is the quick answer, and I can connect you with a person if you want more detail.",
          professional: "Yes. Here are the relevant details based on the information available.",
          casual: "Yep - here is the short version. I can hand this to a teammate if you need more help.",
          concise: "Yes. Summary: this is available, and human support can help with edge cases.",
          formal: "Yes. Based on the available information, this is supported. I can escalate the request if further assistance is required."
        };
        tonePreview.textContent = samples[tone.value] || samples.friendly;
      }
      tone.addEventListener("change", updateTonePreview);
      updateTonePreview();

      var save = h("button", { class: "btn", onclick: function () {
        var newCfg = Object.assign({}, cfg, {
          theme: cfg.theme, botName: botName.value, greeting: greeting.value,
          discountCode: discount.value, requireLead: requireLead.checked, removeBrand: removeBrand.checked,
          tone: tone.value, languagePreference: languagePreference.value,
          slackWebhookUrl: slackWebhook.value, discordWebhookUrl: discordWebhook.value,
          emailNotifications: emailNotifications.checked
        });
        api("/websites/" + s.id, { method: "PUT", body: { widget_config: newCfg } })
          .then(function () { toast("Saved"); navigate("websites"); })
          .catch(function (e) { toast(e.message, "err"); });
      } }, ["Save changes"]);

      form.innerHTML = "";
      form.appendChild(h("div", { class: "card" }, [
        h("h2", null, ["Widget theme"]),
        themeGrid,
        h("div", { class: "field" }, [h("label", null, ["Bot name"]), botName]),
        h("div", { class: "field" }, [h("label", null, ["Welcome message"]), greeting]),
        h("div", { class: "field" }, [h("label", null, ["Brand voice"]), tone, tonePreview]),
        h("div", { class: "field" }, [h("label", null, ["Language preference"]), languagePreference]),
        h("div", { class: "field" }, [h("label", null, ["Competitor discount code (auto-shown when visitor mentions a competitor)"]), discount]),
        h("div", { class: "field" }, [h("label", null, ["Slack escalation webhook"]), slackWebhook]),
        h("div", { class: "field" }, [h("label", null, ["Discord escalation webhook"]), discordWebhook]),
        h("div", { class: "field" }, [h("label", null, [emailNotifications, " Email me when a visitor needs human help"])]),
        h("div", { class: "field" }, [h("label", null, [requireLead, " Require name + email before chat"])]),
        h("div", { class: "field" }, [h("label", null, [removeBrand, " Remove 'Powered by " + BRAND + "' badge", user.plan !== "business" ? h("small", { style: "color:var(--muted);margin-left:6px" }, ["(Business plan only)"]) : null])]),
        save
      ]));
    });

    return layout(h("div", null, [
      h("div", { class: "page-head" }, [h("div", null, [h("h1", null, ["Customize widget"]), h("p", null, ["Change colors, copy, and behaviour."])])]),
      form
    ]), "websites");
  }

  function pageTraining() {
    var siteSel = h("select", { class: "input" });
    var sourcesDiv = h("div", null, ["Pick a website..."]);

    function loadSources() {
      var id = siteSel.value;
      if (!id) return;
      api("/training/" + id + "/sources").then(function (rows) {
        sourcesDiv.innerHTML = "";
        if (!rows.length) {
          sourcesDiv.appendChild(h("div", { class: "empty" }, [h("div", { class: "emoji" }, ["📚"]), "No training data yet."]));
          return;
        }
        var t = h("table", null, [
          h("thead", null, [h("tr", null, [h("th", null, ["Source"]), h("th", null, ["Type"]), h("th", null, ["Chunks"]), h("th", null, [""])])]),
          h("tbody", null, rows.map(function (r) {
            return h("tr", null, [
              h("td", null, [r.source_name || "(unnamed)"]),
              h("td", null, [r.source_type]),
              h("td", null, [String(r.chunks)]),
              h("td", null, [h("button", { class: "btn btn-sm btn-danger", onclick: function () {
                api("/training/" + id + "/source", { method: "DELETE", body: { source_name: r.source_name } }).then(loadSources);
              } }, ["Remove"])])
            ]);
          }))
        ]);
        sourcesDiv.appendChild(t);
      });
    }

    api("/websites").then(function (sites) {
      siteSel.innerHTML = "";
      sites.forEach(function (s) { siteSel.appendChild(h("option", { value: s.id }, [s.name])); });
      siteSel.addEventListener("change", loadSources);
      if (sites.length) loadSources();
    });

    var urlIn = h("input", { class: "input", placeholder: "https://example.com/help" });
    var textIn = h("textarea", { class: "input", rows: 5, placeholder: "Paste any text - FAQs, policies, product info..." });
    var textName = h("input", { class: "input", placeholder: "Source name (e.g. FAQs)" });
    var fileIn = h("input", { type: "file", accept: ".pdf" });

    function trainUrl() {
      api("/training/" + siteSel.value + "/url", { method: "POST", body: { url: urlIn.value } })
        .then(function (r) { toast("Added " + r.chunks + " chunks"); urlIn.value = ""; loadSources(); })
        .catch(function (e) { toast(e.message, "err"); });
    }
    function trainText() {
      api("/training/" + siteSel.value + "/text", { method: "POST", body: { text: textIn.value, name: textName.value || "Manual" } })
        .then(function (r) { toast("Added " + r.chunks + " chunks"); textIn.value = ""; textName.value = ""; loadSources(); })
        .catch(function (e) { toast(e.message, "err"); });
    }
    function trainPdf() {
      if (!fileIn.files[0]) return;
      var fd = new FormData(); fd.append("file", fileIn.files[0]);
      fetch(API + "/training/" + siteSel.value + "/pdf", { method: "POST", headers: { Authorization: "Bearer " + token }, body: fd })
        .then(function (r) { return r.json(); })
        .then(function (r) { if (r.error) throw new Error(r.error); toast("Added " + r.chunks + " chunks"); loadSources(); })
        .catch(function (e) { toast(e.message, "err"); });
    }

    return layout(h("div", null, [
      h("div", { class: "page-head" }, [h("div", null, [h("h1", null, ["Train your AI"]), h("p", null, ["Upload URLs, PDFs, or paste text. AI answers only from your content."])])]),
      h("div", { class: "card" }, [h("h2", null, ["Select website"]), siteSel]),
      h("div", { class: "card" }, [h("h2", null, ["Crawl a URL"]), h("div", { class: "row" }, [urlIn, h("button", { class: "btn", onclick: trainUrl }, ["Add URL"])])]),
      h("div", { class: "card" }, [h("h2", null, ["Upload PDF"]), h("div", { class: "row" }, [fileIn, h("button", { class: "btn", onclick: trainPdf }, ["Upload"])])]),
      h("div", { class: "card" }, [h("h2", null, ["Paste text"]), textName, h("div", { style: "height:10px" }), textIn, h("div", { style: "height:10px" }), h("button", { class: "btn", onclick: trainText }, ["Add text"])]),
      h("div", { class: "card" }, [h("h2", null, ["Current sources"]), sourcesDiv])
    ]), "training");
  }

  function pageConvos() {
    var search = h("input", { class: "input", placeholder: "Search by email, name, or message content...", style: "max-width:360px" });
    var list = h("div", { class: "convo-list" });
    var convoView = h("div", { class: "convo-view" }, [h("div", { class: "empty" }, ["Select a conversation"])]);
    var selectedId = routeArg;

    function loadList() {
      var q = search.value ? "?search=" + encodeURIComponent(search.value) : "";
      api("/conversations" + q).then(function (rows) {
        list.innerHTML = "";
        if (!rows.length) { list.appendChild(h("div", { class: "empty" }, ["No conversations"])); return; }
        rows.forEach(function (c) {
          var senti = c.sentiment_score >= 70 ? "😤" : c.sentiment_score >= 40 ? "😐" : "😊";
          var item = h("div", { class: "convo-item" + (selectedId === c.id ? " active" : ""), onclick: function () { selectedId = c.id; loadList(); openConvo(c.id); } }, [
            h("div", { class: "who" }, [c.lead_name || c.lead_email || "Anonymous", h("span", null, [senti])]),
            h("div", { class: "preview" }, [c.website_name]),
            h("div", { class: "meta" }, [
              h("span", { class: "pill pill-" + c.status }, [c.status]),
              new Date(c.updated_at * 1000).toLocaleString()
            ])
          ]);
          list.appendChild(item);
        });
      });
    }

    function openConvo(id) {
      api("/chat/conversations/" + id + "/messages").then(function (data) {
        var c = data.conversation;
        var msgsBox = h("div", { class: "convo-msgs" }, data.messages.map(function (m) {
          return h("div", { class: "cmsg " + m.role }, [m.content, h("div", { class: "time" }, [new Date(m.created_at * 1000).toLocaleString()])]);
        }));
        var replyIn = h("textarea", { placeholder: "Type your reply..." });
        var sendBtn = h("button", { class: "btn", onclick: function () {
          if (!replyIn.value.trim()) return;
          api("/chat/conversations/" + id + "/reply", { method: "POST", body: { message: replyIn.value } })
            .then(function () { replyIn.value = ""; openConvo(id); toast("Reply sent"); })
            .catch(function (e) { toast(e.message, "err"); });
        } }, ["Send"]);

        convoView.innerHTML = "";
        convoView.appendChild(h("div", { class: "convo-head" }, [
          h("div", null, [
            h("h3", null, [c.lead_name || c.lead_email || "Anonymous visitor"]),
            h("div", { class: "info" }, [(c.lead_email || "") + " · " + c.language.toUpperCase() + " · Frustration: " + c.sentiment_score])
          ]),
          h("span", { class: "pill pill-" + c.status }, [c.status])
        ]));
        convoView.appendChild(msgsBox);
        convoView.appendChild(h("div", { class: "convo-reply" }, [replyIn, sendBtn]));
        msgsBox.scrollTop = msgsBox.scrollHeight;
      });
    }

    search.addEventListener("input", function () { clearTimeout(window._svxTm); window._svxTm = setTimeout(loadList, 300); });
    loadList();
    if (selectedId) openConvo(selectedId);

    return layout(h("div", null, [
      h("div", { class: "page-head" }, [h("div", null, [h("h1", null, ["Conversations"]), h("p", null, ["All visitor chats across your websites."])]), search]),
      h("div", { class: "convo-grid" }, [list, convoView])
    ]), "convos");
  }

  function pageLeads() {
    var box = h("div", null, ["Loading..."]);
    api("/leads").then(function (rows) {
      box.innerHTML = "";
      if (!rows.length) { box.appendChild(h("div", { class: "empty" }, [h("div", { class: "emoji" }, ["🎯"]), "No leads captured yet."])); return; }
      var table = h("table", null, [
        h("thead", null, [h("tr", null, [h("th", null, ["Name"]), h("th", null, ["Email"]), h("th", null, ["Website"]), h("th", null, ["Captured"])])]),
        h("tbody", null, rows.map(function (l) {
          return h("tr", null, [
            h("td", null, [l.name || "—"]),
            h("td", null, [l.email]),
            h("td", null, [l.website_name]),
            h("td", null, [new Date(l.captured_at * 1000).toLocaleDateString()])
          ]);
        }))
      ]);
      box.appendChild(table);
    });

    var exportBtn = h("a", { class: "btn", href: "#", onclick: function (e) {
      e.preventDefault();
      fetch("/api/leads/export.csv", { headers: { Authorization: "Bearer " + token } })
        .then(function (r) { return r.blob(); })
        .then(function (blob) {
          var url = URL.createObjectURL(blob);
          var a = document.createElement("a"); a.href = url; a.download = "leads.csv"; a.click();
          setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
        });
    } }, ["Export CSV"]);

    return layout(h("div", null, [
      h("div", { class: "page-head" }, [h("div", null, [h("h1", null, ["Leads"]), h("p", null, ["Everyone who started a chat with their email."])]), exportBtn]),
      h("div", { class: "card" }, [box])
    ]), "leads");
  }

  function pageSettings() {
    var planNames = { free: "Free", pro: "Pro", business: "Business" };
    function upgrade(plan) {
      api("/stripe/checkout", { method: "POST", body: { plan: plan } })
        .then(function (r) { location.href = r.url; })
        .catch(function (e) { toast(e.message, "err"); });
    }
    function portal() {
      api("/stripe/portal", { method: "POST" })
        .then(function (r) { location.href = r.url; })
        .catch(function (e) { toast(e.message, "err"); });
    }

    return layout(h("div", null, [
      h("div", { class: "page-head" }, [h("div", null, [h("h1", null, ["Settings"]), h("p", null, ["Account, billing, and team."])])]),
      h("div", { class: "card" }, [
        h("h2", null, ["Account"]),
        h("p", null, ["Email: " + user.email]),
        h("p", null, ["Plan: ", h("strong", null, [planNames[user.plan] || user.plan])])
      ]),
      h("div", { class: "card" }, [
        h("h2", null, ["Billing"]),
        user.plan === "free"
          ? h("div", { class: "row" }, [
              h("button", { class: "btn", onclick: function () { upgrade("pro"); } }, ["Upgrade to Pro ($19/mo)"]),
              h("button", { class: "btn btn-outline", onclick: function () { upgrade("business"); } }, ["Go Business ($49/mo)"])
            ])
          : h("button", { class: "btn", onclick: portal }, ["Manage subscription"])
      ])
    ]), "settings");
  }

  // ===== Helpers =====
  function renderConvoTable(rows) {
    return h("table", null, [
      h("thead", null, [h("tr", null, [h("th", null, ["Visitor"]), h("th", null, ["Website"]), h("th", null, ["Status"]), h("th", null, ["Sentiment"]), h("th", null, ["Updated"])])]),
      h("tbody", null, rows.map(function (c) {
        return h("tr", { onclick: function () { navigate("convos"); } }, [
          h("td", null, [c.lead_name || c.lead_email || "Anonymous"]),
          h("td", null, [c.website_name]),
          h("td", null, [h("span", { class: "pill pill-" + c.status }, [c.status])]),
          h("td", null, [sentimentText(c.sentiment_score)]),
          h("td", null, [new Date(c.updated_at * 1000).toLocaleDateString()])
        ]);
      }))
    ]);
  }

  // ===== Render =====
  function render() {
    if (!token || !user) {
      var initialHash = location.hash.slice(1) || "login";
      renderAuth(initialHash === "signup" ? "signup" : "login");
      return;
    }
    var app = document.getElementById("app");
    app.innerHTML = "";
    var page;
    switch (view) {
      case "websites": page = pageWebsites(); break;
      case "insights": page = pageInsights(); break;
      case "editsite": page = pageEditSite(); break;
      case "training": page = pageTraining(); break;
      case "convos":   page = pageConvos();   break;
      case "leads":    page = pageLeads();    break;
      case "settings": page = pageSettings(); break;
      case "login":    page = null; renderAuth("login"); return;
      case "signup":   page = null; renderAuth("signup"); return;
      default:         page = pageDashboard();
    }
    if (page) app.appendChild(page);
  }

  // Init
  var initialHash = location.hash.slice(1);
  if (initialHash) { var parts = initialHash.split("/"); view = parts[0]; routeArg = parts[1] || null; }
  render();
})();
