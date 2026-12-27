// Onde Browser — Panneau de personnalisation complet (Ctrl+Alt+P)
// Couleurs & dégradés par espace, fond Nouvel onglet, transparence, thème auto selon l'heure,
// disposition (gauche/droite, largeur, barre d'adresse, arrondis, marges, hauteur onglets),
// mise en veille des onglets, police/taille/animations, presets + export/import/réinitialiser.

(function initOndeCustomizer(win) {
  if (!win || win.OndeCustomizer) return;

  const doc = win.document;
  const root = doc.documentElement;
  if (!root || root.getAttribute("windowtype") !== "navigator:browser") return;

  const Services = win.Services || globalThis.Services;
  const HTML_NS = "http://www.w3.org/1999/xhtml";

  const DEFAULT_CONFIG = {
    themeMode: "dark",          // "dark" | "light" | "auto"
    customBgDark: "#13161c",    // couleur de fond sombre du navigateur
    customBgLight: "#f2f4f8",   // couleur de fond clair du navigateur
    bgTintStrength: 8,          // 0..22 (%) teinte de l'espace sur le fond
    newtabContent: "search",    // "search" | "clock" | "blank"
    defaultEngine: "google",
    sidebarPosition: "left",    // "left" | "right"
    sidebarWidth: 248,          // 200..340
    sidebarOpacity: 100,        // 60..100
    urlbarPosition: "sidebar",  // "sidebar" | "top" | "floating"
    cornerRadius: 12,           // 0..24
    frameMargin: 8,             // 0..18
    tabHeight: 34,              // 28..46
    fontFamily: "system",       // "system" | "segoe" | "mono" | "serif"
    fontSize: 13,               // 12..16
    animations: true,           // true | false
    newtabBgType: "solid",      // "solid" | "aurora" | "image"
    newtabBgImage: "",          // URL image
    tabSleepEnabled: false,
    tabSleepMinutes: 30,
  };

  const PRESETS = [
    {
      name: "Zen Nuit",
      desc: "Sobre, sombre, bleu océan",
      accent: "#38bdf8",
      gradient: false,
      accent2: "#6366f1",
      patch: { themeMode: "dark", cornerRadius: 12, frameMargin: 8, tabHeight: 34, sidebarOpacity: 100, newtabBgType: "solid" },
    },
    {
      name: "Obsidian Violet",
      desc: "Sombre profond inspiré d'Obsidian",
      accent: "#a855f7",
      gradient: false,
      accent2: "#6366f1",
      patch: { themeMode: "dark", cornerRadius: 10, frameMargin: 6, tabHeight: 32, sidebarOpacity: 100, newtabBgType: "aurora" },
    },
    {
      name: "Océan Onde",
      desc: "Dégradé bleu nuit vers cyan",
      accent: "#0ea5e9",
      gradient: true,
      accent2: "#6366f1",
      patch: { themeMode: "dark", cornerRadius: 14, frameMargin: 10, tabHeight: 36, sidebarOpacity: 96, newtabBgType: "aurora" },
    },
    {
      name: "Papier Clair",
      desc: "Lumineux, doux et minimaliste",
      accent: "#2563eb",
      gradient: false,
      accent2: "#0ea5e9",
      patch: { themeMode: "light", cornerRadius: 12, frameMargin: 8, tabHeight: 34, sidebarOpacity: 100, newtabBgType: "solid" },
    },
    {
      name: "Forêt Douce",
      desc: "Émeraude apaisant et bords ronds",
      accent: "#10b981",
      gradient: true,
      accent2: "#0f766e",
      patch: { themeMode: "dark", cornerRadius: 16, frameMargin: 10, tabHeight: 36, sidebarOpacity: 96, newtabBgType: "aurora" },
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

      let css = "";
      if (config.newtabBgType === "aurora") {
        css = `@-moz-document url("about:newtab"), url("about:home"), url("chrome://onde/content/newtab.html") {
          @keyframes ondeAurora {
            0% { background-position: 0% 50%; }
            50% { background-position: 100% 50%; }
            100% { background-position: 0% 50%; }
          }
          body {
            background: linear-gradient(125deg, #0f172a, #1e1b4b, #0c4a6e, #111827) !important;
            background-size: 260% 260% !important;
            animation: ondeAurora 22s ease infinite !important;
          }
        }`;
      } else if (config.newtabBgType === "image" && config.newtabBgImage.trim()) {
        const safeUrl = config.newtabBgImage.trim().replace(/["'()\\]/g, "");
        css = `@-moz-document url("about:newtab"), url("about:home"), url("chrome://onde/content/newtab.html") {
          body {
            background-image: url("${safeUrl}") !important;
            background-size: cover !important;
            background-position: center !important;
            background-attachment: fixed !important;
          }
        }`;
      }

      if (css) {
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
    root.setAttribute("onde-sidebar-pos", config.sidebarPosition);
    root.setAttribute("onde-urlbar-pos", config.urlbarPosition);
    root.setAttribute("onde-no-anim", config.animations ? "false" : "true");

    const baseBg = resolvedTheme === "light"
      ? (config.customBgLight || "#f2f4f8")
      : (config.customBgDark || "#13161c");
    const tintPct = typeof config.bgTintStrength === "number" ? config.bgTintStrength : 8;
    root.style.setProperty("--onde-bg-base", baseBg);
    root.style.setProperty("--onde-tint-strength", `${tintPct}%`);

    root.style.setProperty("--onde-sidebar-width", `${config.sidebarWidth}px`);
    root.style.setProperty("--onde-sidebar-alpha", `${config.sidebarOpacity}%`);
    root.style.setProperty("--onde-radius", `${config.cornerRadius}px`);
    root.style.setProperty("--onde-margin", `${config.frameMargin}px`);
    root.style.setProperty("--onde-tab-height", `${config.tabHeight}px`);
    root.style.setProperty("--onde-font-family", FONT_MAP[config.fontFamily] || FONT_MAP.system);
    root.style.setProperty("--onde-font-size", `${config.fontSize}px`);

    try {
      Services.prefs.setIntPref(
        "layout.css.prefers-color-scheme.content-override",
        resolvedTheme === "dark" ? 0 : 1
      );
    } catch {}

    if (win.OndeUI && win.OndeUI.repositionUrlbar) {
      win.OndeUI.repositionUrlbar(config.urlbarPosition);
    }
    if (win.OndeUI && win.OndeUI.syncThemeButton) {
      win.OndeUI.syncThemeButton(resolvedTheme);
    }

    applyNewTabBackground();
  }

  // Vérification automatique du thème selon l'heure + mise en veille des onglets inutilisés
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

  // Export / Import JSON via FilePicker natif Windows
  function exportStyle() {
    try {
      const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
      fp.init(win.browsingContext || win, "Exporter mon style Onde", Ci.nsIFilePicker.modeSave);
      fp.defaultString = "mon-style-onde.json";
      fp.appendFilter("Style Onde (*.json)", "*.json");
      fp.open((result) => {
        if (result !== Ci.nsIFilePicker.returnOK && result !== Ci.nsIFilePicker.returnReplace) return;
        const payload = {
          ondeStyleVersion: 1,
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

  // ========================================================================
  // Interface du panneau de personnalisation
  // ========================================================================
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
      const ws = win.OndeUI ? win.OndeUI.getActiveWorkspace() : { name: "Principal", color: "#38bdf8", gradient: false, color2: "#6366f1" };

      body.appendChild(el("div", { class: "onde-cust-sec", textContent: `Espace actif : ${ws.emoji ? ws.emoji + " " : ""}${ws.name}` }));

      const c1 = el("input", { type: "color", value: ws.color || "#38bdf8", class: "onde-color-picker" });
      c1.addEventListener("input", () => {
        if (win.OndeUI) win.OndeUI.updateActiveWorkspace({ color: c1.value });
      });
      body.appendChild(makeRow("Couleur d'accent de l'espace", c1));

      const gradToggle = makeToggle(!!ws.gradient, (v) => {
        if (win.OndeUI) win.OndeUI.updateActiveWorkspace({ gradient: v });
      });
      body.appendChild(makeRow("Activer un dégradé sur l'interface", gradToggle));

      const c2 = el("input", { type: "color", value: ws.color2 || "#6366f1", class: "onde-color-picker" });
      c2.addEventListener("input", () => {
        if (win.OndeUI) win.OndeUI.updateActiveWorkspace({ color2: c2.value });
      });
      body.appendChild(makeRow("Deuxième couleur du dégradé", c2));

      body.appendChild(el("div", { class: "onde-cust-sec", textContent: "Thème & Fond du navigateur" }));
      body.appendChild(makeRow("Thème", makeSelect(
        [["dark", "Sombre"], ["light", "Clair"], ["auto", "Automatique (selon l'heure)"]],
        config.themeMode,
        (v) => { config.themeMode = v; saveConfig(); applyConfig(); renderPanelBody(); }
      )));

      const isLightNow = resolveTheme(config.themeMode) === "light";
      const bgPicker = el("input", {
        type: "color",
        value: isLightNow ? (config.customBgLight || "#f2f4f8") : (config.customBgDark || "#13161c"),
        class: "onde-color-picker",
      });
      bgPicker.addEventListener("input", () => {
        if (isLightNow) config.customBgLight = bgPicker.value;
        else config.customBgDark = bgPicker.value;
        saveConfig();
        applyConfig();
      });
      body.appendChild(makeRow("Couleur du fond derrière", bgPicker));

      body.appendChild(makeRow("Teinte de l'espace", makeSlider(0, 22, typeof config.bgTintStrength === "number" ? config.bgTintStrength : 8, "%", (n) => {
        config.bgTintStrength = n; saveConfig(); applyConfig();
      })));

      body.appendChild(makeRow("Opacité barre latérale", makeSlider(65, 100, config.sidebarOpacity, "%", (n) => {
        config.sidebarOpacity = n; saveConfig(); applyConfig();
      })));

      body.appendChild(makeRow("Fond Nouvel onglet", makeSelect(
        [["solid", "Uni épuré"], ["aurora", "Dégradé animé Aurore"], ["image", "Image (URL)"]],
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

      body.appendChild(makeRow("Largeur barre latérale", makeSlider(200, 340, config.sidebarWidth, "px", (n) => {
        config.sidebarWidth = n; saveConfig(); applyConfig();
      })));

      body.appendChild(makeRow("Barre d'adresse", makeSelect(
        [["sidebar", "Dans la barre latérale"], ["top", "En haut"], ["floating", "Flottante au centre"]],
        config.urlbarPosition,
        (v) => { config.urlbarPosition = v; saveConfig(); applyConfig(); }
      )));

      body.appendChild(el("div", { class: "onde-cust-sec", textContent: "Géométrie" }));

      body.appendChild(makeRow("Arrondi des coins", makeSlider(0, 24, config.cornerRadius, "px", (n) => {
        config.cornerRadius = n; saveConfig(); applyConfig();
      })));

      body.appendChild(makeRow("Épaisseur des marges", makeSlider(0, 18, config.frameMargin, "px", (n) => {
        config.frameMargin = n; saveConfig(); applyConfig();
      })));

      body.appendChild(makeRow("Hauteur des onglets", makeSlider(28, 46, config.tabHeight, "px", (n) => {
        config.tabHeight = n; saveConfig(); applyConfig();
      })));
    } else if (activeTab === "comfort") {
      body.appendChild(el("div", { class: "onde-cust-sec", textContent: "Confort visuel" }));

      body.appendChild(makeRow("Police de l'interface", makeSelect(
        [["system", "Système moderne"], ["segoe", "Segoe UI"], ["mono", "Monospace (Code)"], ["serif", "Serif (Lecture)"]],
        config.fontFamily,
        (v) => { config.fontFamily = v; saveConfig(); applyConfig(); }
      )));

      body.appendChild(makeRow("Taille du texte", makeSlider(12, 16, config.fontSize, "px", (n) => {
        config.fontSize = n; saveConfig(); applyConfig();
      })));

      body.appendChild(makeRow("Animations fluides", makeToggle(config.animations, (v) => {
        config.animations = v; saveConfig(); applyConfig();
      })));

      body.appendChild(el("div", { class: "onde-cust-sec", textContent: "Performances (Onglets)" }));

      body.appendChild(makeRow("Mettre en veille les onglets inactifs", makeToggle(config.tabSleepEnabled, (v) => {
        config.tabSleepEnabled = v; saveConfig();
      })));

      body.appendChild(makeRow("Délai avant mise en veille", makeSelect(
        [["15", "15 minutes"], ["30", "30 minutes"], ["60", "1 heure"], ["120", "2 heures"]],
        String(config.tabSleepMinutes),
        (v) => { config.tabSleepMinutes = parseInt(v, 10) || 30; saveConfig(); }
      )));

      const ws = win.OndeUI ? win.OndeUI.getActiveWorkspace() : null;
      if (ws) {
        body.appendChild(el("div", { class: "onde-cust-sec", textContent: "Espace actif" }));
        const emojiIn = el("input", { type: "text", class: "onde-text-input", value: ws.emoji || "", placeholder: "Ex: 🌊, 💼, 📚", style: "width:90px;" });
        emojiIn.addEventListener("change", () => {
          if (win.OndeUI) win.OndeUI.updateActiveWorkspace({ emoji: emojiIn.value.trim() });
        });
        body.appendChild(makeRow("Emoji de l'espace", emojiIn));
      }

      body.appendChild(el("div", { class: "onde-cust-sec", textContent: "Données d'un autre navigateur" }));
      const importBtn = el("button", { class: "onde-modal-btn", textContent: "Importer favoris & mots de passe…" });
      importBtn.addEventListener("click", () => {
        try {
          const { MigrationUtils } = ChromeUtils.importESModule("resource:///modules/MigrationUtils.sys.mjs");
          MigrationUtils.showMigrationWizard(win, {});
        } catch {
          if (win.gBrowser) win.gBrowser.selectedTab = win.gBrowser.addTrustedTab("about:preferences#general");
        }
      });
      body.appendChild(importBtn);
    } else if (activeTab === "share") {
      body.appendChild(el("div", { class: "onde-cust-sec", textContent: "Styles prêts à l'emploi" }));
      const grid = el("div", { class: "onde-preset-grid" });
      for (const p of PRESETS) {
        const card = el("button", { class: "onde-preset-card" });
        const dot = el("span", { class: "onde-preset-swatch" });
        dot.style.background = p.gradient ? `linear-gradient(135deg, ${p.accent}, ${p.accent2})` : p.accent;
        const info = el("div", { style: "text-align:left;" });
        info.appendChild(el("div", { textContent: p.name, style: "font-weight:600;font-size:12px;" }));
        info.appendChild(el("div", { textContent: p.desc, style: "font-size:11px;opacity:0.7;" }));
        card.appendChild(dot);
        card.appendChild(info);
        card.addEventListener("click", () => {
          config = Object.assign({}, config, p.patch);
          saveConfig();
          if (win.OndeUI) {
            win.OndeUI.updateActiveWorkspace({ color: p.accent, gradient: p.gradient, color2: p.accent2 });
          }
          applyConfig();
          renderPanelBody();
        });
        grid.appendChild(card);
      }
      body.appendChild(grid);

      body.appendChild(el("div", { class: "onde-cust-sec", textContent: "Exporter / Importer" }));
      const btnRow = el("div", { style: "display:flex;flex-wrap:wrap;gap:8px;" });
      const bExp = el("button", { class: "onde-modal-btn", textContent: "Exporter (.json)" });
      const bImp = el("button", { class: "onde-modal-btn", textContent: "Importer (.json)" });
      const bReset = el("button", { class: "onde-modal-btn", textContent: "Réinitialiser", style: "margin-left:auto;color:#f87171;" });
      bExp.addEventListener("click", exportStyle);
      bImp.addEventListener("click", importStyle);
      bReset.addEventListener("click", () => {
        config = Object.assign({}, DEFAULT_CONFIG);
        saveConfig();
        if (win.OndeUI) win.OndeUI.updateActiveWorkspace({ gradient: false });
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
      ["colors", "Couleurs"],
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
    const cur = resolveTheme(config.themeMode);
    config.themeMode = cur === "dark" ? "light" : "dark";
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
