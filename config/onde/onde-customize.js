// Onde Browser v0.8.0 — Personnalisation & Thèmes (défaut : Zen Classique)

(function initOndeCustomizer(win) {
  if (!win || win.OndeCustomizer) return;

  const doc = win.document;
  const root = doc.documentElement;
  if (!root || root.getAttribute("windowtype") !== "navigator:browser") return;

  const Services = win.Services || globalThis.Services;
  const HTML_NS = "http://www.w3.org/1999/xhtml";

  const DEFAULT_CONFIG = {
    themeMode: "classic",       // "classic" | "dark" | "light" | "auto"
    customBgDark: "#1f1f22",
    customBgLight: "#e6e4e1",
    bgTintStrength: 0,
    newtabContent: "search",    // "search" | "blank"
    defaultEngine: "google",
    sidebarPosition: "left",    // "left" | "right"
    sidebarWidth: 240,          // --sidebar-w: 240px
    sidebarOpacity: 100,
    urlbarPosition: "top",      // "top" | "floating"
    cornerRadius: 8,            // --radius: 8px
    frameMargin: 6,             // --gap: 6px
    tabHeight: 36,              // --tab-h: 36px
    fontFamily: "system",
    fontSize: 13,
    animations: true,
    newtabBgType: "waves",      // "waves" (6 couches SVG) | "image"
    newtabBgImage: "",
    tabSleepEnabled: false,
    tabSleepMinutes: 30,
  };

  const PRESETS = [
    {
      name: "Zen Classique",
      desc: "Pierre chaude (#aba7a4 / #a39e9b), onglet #d9d7d5",
      accent: "#2b2a2a",
      gradient: false,
      accent2: "#626262",
      patch: {
        themeMode: "classic",
        sidebarWidth: 240,
        cornerRadius: 8,
        frameMargin: 6,
        tabHeight: 36,
        newtabBgType: "waves",
      },
    },
    {
      name: "Zen Nuit",
      desc: "Anthracite sobre et reposant",
      accent: "#38bdf8",
      gradient: false,
      accent2: "#6366f1",
      patch: {
        themeMode: "dark",
        sidebarWidth: 240,
        cornerRadius: 8,
        frameMargin: 6,
        tabHeight: 36,
        newtabBgType: "waves",
      },
    },
    {
      name: "Papier Clair",
      desc: "Clair lumineux et minimaliste",
      accent: "#2563eb",
      gradient: false,
      accent2: "#0ea5e9",
      patch: {
        themeMode: "light",
        sidebarWidth: 240,
        cornerRadius: 8,
        frameMargin: 6,
        tabHeight: 36,
        newtabBgType: "waves",
      },
    },
  ];

  const FONT_MAP = {
    system: '"Segoe UI Variable", "Segoe UI", system-ui, -apple-system, sans-serif',
    segoe: '"Segoe UI", Tahoma, sans-serif',
    mono: '"Cascadia Code", "JetBrains Mono", Consolas, monospace',
    serif: 'Georgia, "Times New Roman", serif',
  };

  function el(tag, attrs = {}) {
    const node = doc.createElementNS(HTML_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "textContent") node.textContent = v;
      else node.setAttribute(k, v);
    }
    return node;
  }

  function loadConfig() {
    try {
      const raw = Services.prefs.getStringPref("onde.styleConfig", "");
      if (raw) return Object.assign({}, DEFAULT_CONFIG, JSON.parse(raw));
    } catch {}
    return Object.assign({}, DEFAULT_CONFIG);
  }

  let config = loadConfig();
  let dynamicNewTabSheetURI = null;

  function saveConfig() {
    try {
      Services.prefs.setStringPref("onde.styleConfig", JSON.stringify(config));
    } catch {}
  }

  function resolveTheme(mode) {
    if (mode === "classic") return "classic";
    if (mode === "light") return "light";
    if (mode === "dark") return "dark";
    const hour = new Date().getHours();
    return hour >= 7 && hour < 19 ? "light" : "dark";
  }

  function applyNewTabBackground() {
    try {
      const sss = Cc["@mozilla.org/content/style-sheet-service;1"].getService(Ci.nsIStyleSheetService);
      if (dynamicNewTabSheetURI && sss.sheetRegistered(dynamicNewTabSheetURI, sss.USER_SHEET)) {
        sss.unregisterSheet(dynamicNewTabSheetURI, sss.USER_SHEET);
      }
      dynamicNewTabSheetURI = null;

      if (config.newtabBgType === "image" && config.newtabBgImage.trim()) {
        const safeUrl = config.newtabBgImage.trim().replace(/["'()\\]/g, "");
        const css = `@-moz-document url("chrome://onde/content/newtab.html") {
          .onde-bg-svg { display: none !important; }
          body {
            background-image: url("${safeUrl}") !important;
            background-size: cover !important;
            background-position: center !important;
          }
        }`;
        dynamicNewTabSheetURI = Services.io.newURI("data:text/css;charset=utf-8," + encodeURIComponent(css));
        sss.loadAndRegisterSheet(dynamicNewTabSheetURI, sss.USER_SHEET);
      }
    } catch (e) {
      console.error("[Onde Customizer] Erreur fond Nouvel onglet:", e);
    }
  }

  function applyConfig() {
    const resolvedTheme = resolveTheme(config.themeMode);
    root.setAttribute("onde-theme", resolvedTheme);
    root.setAttribute("onde-sidebar-pos", config.sidebarPosition || "left");
    root.setAttribute("onde-urlbar-pos", config.urlbarPosition || "top");
    root.setAttribute("onde-no-anim", config.animations ? "false" : "true");

    root.style.setProperty("--sidebar-w", `${config.sidebarWidth || 240}px`);
    root.style.setProperty("--radius", `${typeof config.cornerRadius === "number" ? config.cornerRadius : 8}px`);
    root.style.setProperty("--gap", `${typeof config.frameMargin === "number" ? config.frameMargin : 6}px`);
    root.style.setProperty("--tab-h", `${config.tabHeight || 36}px`);
    root.style.setProperty("--onde-font-family", FONT_MAP[config.fontFamily] || FONT_MAP.system);
    root.style.setProperty("--onde-font-size", `${config.fontSize || 13}px`);

    if (win.OndeUI && win.OndeUI.repositionUrlbar) {
      win.OndeUI.repositionUrlbar(config.urlbarPosition || "top");
    }

    applyNewTabBackground();
  }

  function startBackgroundTimers() {
    if (win.__ondeTimersStarted) return;
    win.__ondeTimersStarted = true;

    win.setInterval(() => {
      if (config.themeMode === "auto") {
        applyConfig();
      }
      if (config.tabSleepEnabled && win.gBrowser) {
        const now = Date.now();
        const limitMs = Math.max(5, config.tabSleepMinutes || 30) * 60 * 1000;
        for (const tab of win.gBrowser.tabs) {
          if (tab.selected || tab.pinned || tab.closing || tab.soundPlaying) continue;
          const lastAccessed = tab.lastAccessed || now;
          if (now - lastAccessed > limitMs && !tab.hasAttribute("pending")) {
            try { win.gBrowser.discardBrowser(tab); } catch {}
          }
        }
      }
    }, 60 * 1000);
  }

  function exportStyle() {
    try {
      const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
      fp.init(win.browsingContext || win, "Exporter mon style Onde", Ci.nsIFilePicker.modeSave);
      fp.defaultString = "mon-style-onde.json";
      fp.appendFilter("Style Onde (*.json)", "*.json");
      fp.open((result) => {
        if (result !== Ci.nsIFilePicker.returnOK && result !== Ci.nsIFilePicker.returnReplace) return;
        const payload = {
          ondeStyleVersion: 2,
          config,
          workspaces: win.OndeUI ? win.OndeUI.getWorkspaces() : [],
        };
        const data = new TextEncoder().encode(JSON.stringify(payload, null, 2));
        IOUtils.write(fp.file.path, data);
      });
    } catch (e) {
      console.error("[Onde] Export impossible:", e);
    }
  }

  function importStyle() {
    try {
      const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
      fp.init(win.browsingContext || win, "Importer un style Onde", Ci.nsIFilePicker.modeOpen);
      fp.appendFilter("Style Onde (*.json)", "*.json");
      fp.open(async (result) => {
        if (result !== Ci.nsIFilePicker.returnOK) return;
        try {
          const text = await IOUtils.readUTF8(fp.file.path);
          const parsed = JSON.parse(text);
          if (parsed && parsed.config) {
            config = Object.assign({}, DEFAULT_CONFIG, parsed.config);
            saveConfig();
            applyConfig();
          }
          if (parsed && Array.isArray(parsed.workspaces) && parsed.workspaces.length && win.OndeUI) {
            win.OndeUI.setWorkspaces(parsed.workspaces);
          }
          renderPanelBody();
        } catch (err) {
          console.error("[Onde] Fichier style invalide:", err);
        }
      });
    } catch (e) {
      console.error("[Onde] Import impossible:", e);
    }
  }

  let activeTab = "colors";

  function makeRow(label, control) {
    const row = el("div", { class: "onde-cust-row" });
    row.appendChild(el("span", { class: "onde-cust-label", textContent: label }));
    row.appendChild(control);
    return row;
  }

  function makeSlider(min, max, val, suffix, onChange) {
    const wrap = el("div", { style: "display:flex;align-items:center;gap:8px;" });
    const input = el("input", { type: "range", min: String(min), max: String(max), value: String(val), class: "onde-slider" });
    const readout = el("span", { class: "onde-cust-val", textContent: `${val}${suffix}` });
    input.addEventListener("input", () => {
      const n = parseInt(input.value, 10);
      readout.textContent = `${n}${suffix}`;
      onChange(n);
    });
    wrap.appendChild(input);
    wrap.appendChild(readout);
    return wrap;
  }

  function makeSelect(options, current, onChange) {
    const sel = el("select", { class: "onde-select" });
    for (const [val, label] of options) {
      const opt = el("option", { value: val, textContent: label });
      if (val === current) opt.setAttribute("selected", "selected");
      sel.appendChild(opt);
    }
    sel.addEventListener("change", () => onChange(sel.value));
    return sel;
  }

  function makeToggle(checked, onChange) {
    const input = el("input", { type: "checkbox", class: "onde-checkbox" });
    input.checked = !!checked;
    input.addEventListener("change", () => onChange(input.checked));
    return input;
  }

  function renderPanelBody() {
    const body = doc.getElementById("onde-cust-body");
    if (!body) return;
    body.textContent = "";

    if (activeTab === "colors") {
      const ws = win.OndeUI ? win.OndeUI.getActiveWorkspace() : { name: "Principal", color: "#2b2a2a" };

      body.appendChild(el("div", { class: "onde-cust-sec", textContent: "Thème de l'interface" }));
      body.appendChild(makeRow("Thème", makeSelect(
        [
          ["classic", "Zen Classique (#aba7a4 / #a39e9b)"],
          ["dark", "Sombre"],
          ["light", "Clair"],
          ["auto", "Automatique (selon l'heure)"],
        ],
        config.themeMode,
        (v) => { config.themeMode = v; saveConfig(); applyConfig(); renderPanelBody(); }
      )));

      body.appendChild(el("div", { class: "onde-cust-sec", textContent: `Pastille espace : ${ws.name}` }));
      const c1 = el("input", { type: "color", value: ws.color || "#2b2a2a", class: "onde-color-picker" });
      c1.addEventListener("input", () => {
        if (win.OndeUI) win.OndeUI.updateActiveWorkspace({ color: c1.value });
      });
      body.appendChild(makeRow("Couleur de la pastille", c1));

      body.appendChild(makeRow("Fond page d'accueil", makeSelect(
        [["waves", "Crête Onde 6 couches (SVG)"], ["image", "Image personnalisée (URL)"]],
        config.newtabBgType,
        (v) => { config.newtabBgType = v; saveConfig(); applyConfig(); renderPanelBody(); }
      )));

      if (config.newtabBgType === "image") {
        const urlIn = el("input", {
          type: "text",
          class: "onde-text-input",
          value: config.newtabBgImage || "",
          placeholder: "https://…/fond.jpg",
        });
        urlIn.addEventListener("change", () => {
          config.newtabBgImage = urlIn.value; saveConfig(); applyConfig();
        });
        body.appendChild(makeRow("URL de l'image", urlIn));
      }
    } else if (activeTab === "layout") {
      body.appendChild(el("div", { class: "onde-cust-sec", textContent: "Disposition" }));

      body.appendChild(makeRow("Barre latérale", makeSelect(
        [["left", "À gauche"], ["right", "À droite"]],
        config.sidebarPosition,
        (v) => { config.sidebarPosition = v; saveConfig(); applyConfig(); }
      )));

      body.appendChild(makeRow("Largeur barre latérale", makeSlider(200, 320, config.sidebarWidth, "px", (n) => {
        config.sidebarWidth = n; saveConfig(); applyConfig();
      })));

      body.appendChild(el("div", { class: "onde-cust-sec", textContent: "Géométrie" }));

      body.appendChild(makeRow("Arrondi des coins", makeSlider(0, 20, config.cornerRadius, "px", (n) => {
        config.cornerRadius = n; saveConfig(); applyConfig();
      })));

      body.appendChild(makeRow("Marge autour du contenu", makeSlider(0, 16, config.frameMargin, "px", (n) => {
        config.frameMargin = n; saveConfig(); applyConfig();
      })));

      body.appendChild(makeRow("Hauteur des onglets", makeSlider(30, 44, config.tabHeight, "px", (n) => {
        config.tabHeight = n; saveConfig(); applyConfig();
      })));
    } else if (activeTab === "comfort") {
      body.appendChild(el("div", { class: "onde-cust-sec", textContent: "Confort" }));

      body.appendChild(makeRow("Police", makeSelect(
        [["system", "Système moderne"], ["segoe", "Segoe UI"], ["mono", "Monospace"], ["serif", "Serif"]],
        config.fontFamily,
        (v) => { config.fontFamily = v; saveConfig(); applyConfig(); }
      )));

      body.appendChild(makeRow("Taille du texte", makeSlider(12, 16, config.fontSize, "px", (n) => {
        config.fontSize = n; saveConfig(); applyConfig();
      })));

      body.appendChild(makeRow("Animations", makeToggle(config.animations, (v) => {
        config.animations = v; saveConfig(); applyConfig();
      })));

      body.appendChild(makeRow("Veille onglets inactifs", makeToggle(config.tabSleepEnabled, (v) => {
        config.tabSleepEnabled = v; saveConfig();
      })));
    } else if (activeTab === "share") {
      body.appendChild(el("div", { class: "onde-cust-sec", textContent: "Styles prêts à l'emploi" }));
      const grid = el("div", { class: "onde-preset-grid" });
      for (const p of PRESETS) {
        const card = el("button", { class: "onde-preset-card" });
        const dot = el("span", { class: "onde-preset-swatch" });
        dot.style.background = p.accent;
        const info = el("div", { style: "text-align:left;" });
        info.appendChild(el("div", { textContent: p.name, style: "font-weight:600;font-size:12px;" }));
        info.appendChild(el("div", { textContent: p.desc, style: "font-size:11px;opacity:0.75;" }));
        card.appendChild(dot);
        card.appendChild(info);
        card.addEventListener("click", () => {
          config = Object.assign({}, config, p.patch);
          saveConfig();
          if (win.OndeUI) win.OndeUI.updateActiveWorkspace({ color: p.accent, gradient: false });
          applyConfig();
          renderPanelBody();
        });
        grid.appendChild(card);
      }
      body.appendChild(grid);

      body.appendChild(el("div", { class: "onde-cust-sec", textContent: "Partage & Réinitialisation" }));
      const btnRow = el("div", { style: "display:flex;flex-wrap:wrap;gap:8px;" });
      const bExp = el("button", { class: "onde-modal-btn", textContent: "Exporter (.json)" });
      const bImp = el("button", { class: "onde-modal-btn", textContent: "Importer (.json)" });
      const bReset = el("button", { class: "onde-modal-btn", textContent: "Réinitialiser" });
      bExp.addEventListener("click", exportStyle);
      bImp.addEventListener("click", importStyle);
      bReset.addEventListener("click", () => {
        config = Object.assign({}, DEFAULT_CONFIG);
        saveConfig();
        applyConfig();
        renderPanelBody();
      });
      btnRow.appendChild(bExp);
      btnRow.appendChild(bImp);
      btnRow.appendChild(bReset);
      body.appendChild(btnRow);
    }
  }

  function setupDrawer() {
    if (doc.getElementById("onde-cust-backdrop")) return;
    const bd = el("div", { id: "onde-cust-backdrop" });
    const drawer = el("div", { id: "onde-cust-drawer" });

    const header = el("div", { id: "onde-cust-header" });
    header.appendChild(el("span", { textContent: "Personnaliser Onde", style: "font-weight:600;font-size:14px;" }));
    const closeBtn = el("button", { class: "onde-chip-btn", textContent: "✕", title: "Fermer (Échap)" });
    closeBtn.addEventListener("click", close);
    header.appendChild(closeBtn);

    const tabs = el("div", { id: "onde-cust-tabs" });
    const tabDefs = [
      ["colors", "Thème"],
      ["layout", "Disposition"],
      ["comfort", "Confort"],
      ["share", "Styles"],
    ];
    for (const [id, label] of tabDefs) {
      const b = el("button", {
        class: "onde-chip-btn",
        "data-tab": id,
        "data-active": id === activeTab ? "true" : "false",
        textContent: label,
      });
      b.addEventListener("click", () => {
        activeTab = id;
        for (const child of tabs.children) {
          child.setAttribute("data-active", child.getAttribute("data-tab") === id ? "true" : "false");
        }
        renderPanelBody();
      });
      tabs.appendChild(b);
    }

    const body = el("div", { id: "onde-cust-body" });
    bd.addEventListener("click", (ev) => {
      if (ev.target === bd) close();
    });

    drawer.appendChild(header);
    drawer.appendChild(tabs);
    drawer.appendChild(body);
    bd.appendChild(drawer);
    root.appendChild(bd);
  }

  function open() {
    setupDrawer();
    const bd = doc.getElementById("onde-cust-backdrop");
    if (bd) bd.setAttribute("data-open", "true");
    renderPanelBody();
  }

  function close() {
    const bd = doc.getElementById("onde-cust-backdrop");
    if (bd) bd.removeAttribute("data-open");
  }

  function isOpen() {
    const bd = doc.getElementById("onde-cust-backdrop");
    return !!(bd && bd.getAttribute("data-open") === "true");
  }

  function toggleThemeQuick() {
    config.themeMode = config.themeMode === "dark" ? "classic" : "dark";
    saveConfig();
    applyConfig();
  }

  win.OndeCustomizer = {
    open,
    close,
    isOpen,
    applyConfig,
    reloadAndApply: () => {
      config = loadConfig();
      applyConfig();
    },
    toggleThemeQuick,
    getConfig: () => config,
  };

  startBackgroundTimers();
})(this);
