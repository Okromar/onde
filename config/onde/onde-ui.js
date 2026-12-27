// Onde Browser v0.3.0 — Contrôleur d'interface Zen
// - Déplace la barre d'adresse & navigation (← → ↻) + menu dans la barre latérale
// - Bas-gauche épuré : espaces de travail colorés + Paramètres
// - Mode compact (masque la barre latérale, revient au survol gauche)
// - Écran partagé entre deux onglets (Ctrl+Alt+S)
// - Thèmes clair / sombre
// - Palette de commandes et onglets (Ctrl+K)

(function initOndeUI(win) {
  if (!win || win.__ondeInitialized) return;
  win.__ondeInitialized = true;

  const doc = win.document;
  const root = doc.documentElement;
  if (!root || root.getAttribute("windowtype") !== "navigator:browser") return;

  const { Services } = ChromeUtils.importESModule("resource://gre/modules/Services.sys.mjs");
  const HTML_NS = "http://www.w3.org/1999/xhtml";
  const SVG_NS = "http://www.w3.org/2000/svg";

  const DEFAULT_WORKSPACES = [
    { id: "principal", name: "Principal", color: "#38bdf8" },
    { id: "travail", name: "Travail", color: "#8b5cf6" },
    { id: "perso", name: "Perso", color: "#10b981" },
    { id: "idees", name: "Idées", color: "#f59e0b" },
  ];

  const PALETTE_COLORS = [
    "#38bdf8", "#8b5cf6", "#10b981", "#f59e0b",
    "#f43f5e", "#ec4899", "#14b8a6", "#6366f1",
  ];

  function getStrPref(name, fallback) {
    try { return Services.prefs.getStringPref(name, fallback); } catch { return fallback; }
  }
  function setStrPref(name, value) {
    try { Services.prefs.setStringPref(name, value); } catch {}
  }
  function getBoolPref(name, fallback) {
    try { return Services.prefs.getBoolPref(name, fallback); } catch { return fallback; }
  }
  function setBoolPref(name, value) {
    try { Services.prefs.setBoolPref(name, value); } catch {}
  }

  function el(tag, attrs = {}) {
    const node = doc.createElementNS(HTML_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "textContent") node.textContent = v;
      else node.setAttribute(k, v);
    }
    return node;
  }

  function svgIcon(shapes, size = 15) {
    const svg = doc.createElementNS(SVG_NS, "svg");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    for (const [tag, attrs] of shapes) {
      const s = doc.createElementNS(SVG_NS, tag);
      for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
      svg.appendChild(s);
    }
    return svg;
  }

  // ========================================================================
  // 1. Thèmes Clair / Sombre
  // ========================================================================
  let currentTheme = getStrPref("onde.theme", "dark");

  function applyTheme(theme) {
    currentTheme = theme === "light" ? "light" : "dark";
    root.setAttribute("onde-theme", currentTheme);
    setStrPref("onde.theme", currentTheme);
    try {
      Services.prefs.setIntPref(
        "layout.css.prefers-color-scheme.content-override",
        currentTheme === "dark" ? 0 : 1
      );
    } catch {}
    const btn = doc.getElementById("onde-theme-btn");
    if (btn) {
      btn.setAttribute("title", currentTheme === "dark" ? "Passer en thème clair" : "Passer en thème sombre");
      btn.textContent = "";
      btn.appendChild(
        currentTheme === "dark"
          ? svgIcon([
              ["circle", { cx: "12", cy: "12", r: "4" }],
              ["path", { d: "M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41" }],
            ])
          : svgIcon([["path", { d: "M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" }]])
      );
    }
  }

  // ========================================================================
  // 2. Mode Compact (barre latérale masquée, revient au survol gauche)
  // ========================================================================
  let compactMode = getBoolPref("onde.compactMode", false);
  let peekTimer = null;

  function applyCompactMode(enabled) {
    compactMode = !!enabled;
    root.setAttribute("onde-compact", compactMode ? "true" : "false");
    setBoolPref("onde.compactMode", compactMode);
    const btn = doc.getElementById("onde-compact-btn");
    if (btn) btn.setAttribute("data-active", compactMode ? "true" : "false");
    if (!compactMode) root.removeAttribute("onde-sidebar-peek");
  }

  function setupCompactHoverTrigger() {
    if (doc.getElementById("onde-compact-trigger")) return;
    const trigger = el("div", { id: "onde-compact-trigger" });
    root.appendChild(trigger);

    const showPeek = () => {
      if (!compactMode) return;
      if (peekTimer) { win.clearTimeout(peekTimer); peekTimer = null; }
      root.setAttribute("onde-sidebar-peek", "true");
    };

    const scheduleHidePeek = () => {
      if (!compactMode) return;
      if (peekTimer) win.clearTimeout(peekTimer);
      peekTimer = win.setTimeout(() => {
        const sb = doc.getElementById("sidebar-main");
        const modal = doc.getElementById("onde-ws-modal");
        const urlbar = doc.getElementById("urlbar");
        const hoveringSidebar = sb && sb.matches(":hover");
        const modalOpen = modal && modal.getAttribute("data-open") === "true";
        const urlbarOpen = urlbar && (urlbar.hasAttribute("open") || urlbar.hasAttribute("focused"));
        if (!hoveringSidebar && !modalOpen && !urlbarOpen) {
          root.removeAttribute("onde-sidebar-peek");
        }
      }, 280);
    };

    trigger.addEventListener("mouseenter", showPeek);
    const sb = doc.getElementById("sidebar-main");
    if (sb) {
      sb.addEventListener("mouseenter", showPeek);
      sb.addEventListener("mouseleave", scheduleHidePeek);
    }
  }

  // ========================================================================
  // 3. Écran partagé entre deux onglets (Split Screen)
  // ========================================================================
  let splitTabs = null;

  function getTabPanel(tab) {
    if (!tab) return null;
    const id = tab.getAttribute("linkedpanel");
    return id ? doc.getElementById(id) : null;
  }

  function updateSplitFocusHighlight() {
    if (!splitTabs || !win.gBrowser) return;
    const active = win.gBrowser.selectedTab;
    for (const t of splitTabs) {
      const panel = getTabPanel(t);
      if (panel) panel.setAttribute("onde-split-active", t === active ? "true" : "false");
    }
  }

  function clearSplitScreen() {
    const panelsContainer = doc.getElementById("tabbrowser-tabpanels");
    if (panelsContainer) panelsContainer.removeAttribute("onde-split");
    if (splitTabs) {
      for (const t of splitTabs) {
        if (t) t.removeAttribute("onde-split-tab");
        const panel = getTabPanel(t);
        if (panel) {
          panel.removeAttribute("onde-split-pane");
          panel.removeAttribute("onde-split-active");
        }
      }
    }
    splitTabs = null;
    const btn = doc.getElementById("onde-split-btn");
    if (btn) btn.setAttribute("data-active", "false");
  }

  function toggleSplitScreen() {
    if (!win.gBrowser) return;
    if (splitTabs) { clearSplitScreen(); return; }

    const visibleTabs = Array.from(win.gBrowser.tabs).filter(
      (t) => t.getAttribute("onde-ws-hidden") !== "true" && !t.closing
    );
    const tabA = win.gBrowser.selectedTab;
    let tabB = visibleTabs.find((t) => t !== tabA);

    if (!tabB) {
      tabB = win.gBrowser.addTrustedTab("about:newtab", { inBackground: true });
      tabB.dataset.ondeWorkspace = activeWorkspaceId;
    }

    const panelA = getTabPanel(tabA);
    const panelB = getTabPanel(tabB);
    const panelsContainer = doc.getElementById("tabbrowser-tabpanels");
    if (!panelA || !panelB || !panelsContainer) return;

    splitTabs = [tabA, tabB];
    panelsContainer.setAttribute("onde-split", "true");
    panelA.setAttribute("onde-split-pane", "left");
    panelB.setAttribute("onde-split-pane", "right");
    tabA.setAttribute("onde-split-tab", "true");
    tabB.setAttribute("onde-split-tab", "true");

    for (const [pane, tab] of [[panelA, tabA], [panelB, tabB]]) {
      if (!pane.__ondeSplitListener) {
        pane.__ondeSplitListener = true;
        pane.addEventListener("mousedown", () => {
          if (splitTabs && splitTabs.includes(tab) && win.gBrowser.selectedTab !== tab) {
            win.gBrowser.selectedTab = tab;
            updateSplitFocusHighlight();
          }
        }, true);
      }
    }

    updateSplitFocusHighlight();
    const btn = doc.getElementById("onde-split-btn");
    if (btn) btn.setAttribute("data-active", "true");
  }

  // ========================================================================
  // 4. Espaces de travail colorés (Workspaces)
  // ========================================================================
  function loadWorkspaces() {
    try {
      const raw = getStrPref("onde.workspaces", "");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_WORKSPACES.slice();
  }

  function saveWorkspaces(list) {
    setStrPref("onde.workspaces", JSON.stringify(list));
  }

  let workspaces = loadWorkspaces();
  let activeWorkspaceId = getStrPref("onde.activeWorkspace", workspaces[0].id);
  if (!workspaces.some((w) => w.id === activeWorkspaceId)) {
    activeWorkspaceId = workspaces[0].id;
  }

  function getActiveWorkspace() {
    return workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];
  }

  function applyWorkspaceFilter(ensureTab = true) {
    if (!win.gBrowser) return;
    const ws = getActiveWorkspace();
    root.style.setProperty("--onde-accent", ws.color);

    const headerName = doc.getElementById("onde-ws-header-name");
    if (headerName) headerName.textContent = ws.name;

    const allTabs = Array.from(win.gBrowser.tabs);
    const wsTabs = [];

    for (const tab of allTabs) {
      if (!tab.dataset.ondeWorkspace) tab.dataset.ondeWorkspace = activeWorkspaceId;
      if (tab.dataset.ondeWorkspace === activeWorkspaceId) {
        tab.removeAttribute("onde-ws-hidden");
        wsTabs.push(tab);
      } else {
        tab.setAttribute("onde-ws-hidden", "true");
      }
    }

    if (ensureTab && wsTabs.length === 0) {
      const fresh = win.gBrowser.addTrustedTab("about:newtab");
      fresh.dataset.ondeWorkspace = activeWorkspaceId;
      fresh.removeAttribute("onde-ws-hidden");
      win.gBrowser.selectedTab = fresh;
    } else if (
      win.gBrowser.selectedTab &&
      win.gBrowser.selectedTab.getAttribute("onde-ws-hidden") === "true" &&
      wsTabs.length > 0
    ) {
      win.gBrowser.selectedTab = wsTabs[0];
    }

    renderWorkspaceDock();
  }

  function switchWorkspace(wsId) {
    if (wsId === activeWorkspaceId) return;
    if (splitTabs) clearSplitScreen();
    activeWorkspaceId = wsId;
    setStrPref("onde.activeWorkspace", wsId);
    applyWorkspaceFilter(true);
  }

  function renderWorkspaceDock() {
    const dock = doc.getElementById("onde-ws-dock");
    if (!dock) return;
    dock.textContent = "";

    for (const ws of workspaces) {
      const pill = el("button", {
        class: "onde-ws-pill",
        title: `${ws.name} (clic droit pour supprimer)`,
        "data-active": ws.id === activeWorkspaceId ? "true" : "false",
      });
      const dot = el("span", { class: "onde-ws-dot" });
      dot.style.backgroundColor = ws.color;
      pill.appendChild(dot);

      pill.addEventListener("click", () => switchWorkspace(ws.id));
      pill.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        if (workspaces.length <= 1) return;
        const fallbackId = workspaces.find((w) => w.id !== ws.id).id;
        if (win.gBrowser) {
          for (const t of win.gBrowser.tabs) {
            if (t.dataset.ondeWorkspace === ws.id) t.dataset.ondeWorkspace = fallbackId;
          }
        }
        workspaces = workspaces.filter((w) => w.id !== ws.id);
        saveWorkspaces(workspaces);
        if (activeWorkspaceId === ws.id) {
          activeWorkspaceId = fallbackId;
          setStrPref("onde.activeWorkspace", activeWorkspaceId);
        }
        applyWorkspaceFilter(true);
      });

      dock.appendChild(pill);
    }

    const addBtn = el("button", {
      class: "onde-ws-add",
      title: "Nouvel espace de travail",
      textContent: "+",
    });
    addBtn.addEventListener("click", openWorkspaceModal);
    dock.appendChild(addBtn);
  }

  let selectedModalColor = PALETTE_COLORS[0];

  function setupWorkspaceModal() {
    if (doc.getElementById("onde-ws-modal")) return;
    const modal = el("div", { id: "onde-ws-modal" });
    modal.appendChild(el("div", { textContent: "Nouvel espace de travail", style: "font-weight:600;font-size:13px;" }));

    const input = el("input", { id: "onde-ws-input", type: "text", placeholder: "Nom (ex: Études, Musique…)" });
    const colorsRow = el("div", { id: "onde-ws-colors" });
    for (const c of PALETTE_COLORS) {
      const sw = el("button", {
        class: "onde-color-swatch",
        "data-color": c,
        "data-selected": c === selectedModalColor ? "true" : "false",
      });
      sw.style.backgroundColor = c;
      sw.addEventListener("click", () => {
        selectedModalColor = c;
        for (const child of colorsRow.children) {
          child.setAttribute("data-selected", child.getAttribute("data-color") === c ? "true" : "false");
        }
      });
      colorsRow.appendChild(sw);
    }

    const actions = el("div", { id: "onde-ws-actions" });
    const cancelBtn = el("button", { class: "onde-modal-btn", textContent: "Annuler" });
    const createBtn = el("button", { class: "onde-modal-btn onde-modal-btn-primary", textContent: "Créer" });

    const closeModal = () => { modal.removeAttribute("data-open"); input.value = ""; };
    const submit = () => {
      const name = input.value.trim();
      if (!name) return;
      const id = "ws-" + Date.now();
      workspaces.push({ id, name, color: selectedModalColor });
      saveWorkspaces(workspaces);
      closeModal();
      switchWorkspace(id);
    };

    cancelBtn.addEventListener("click", closeModal);
    createBtn.addEventListener("click", submit);
    input.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") submit();
      if (ev.key === "Escape") closeModal();
    });

    actions.appendChild(cancelBtn);
    actions.appendChild(createBtn);
    modal.appendChild(input);
    modal.appendChild(colorsRow);
    modal.appendChild(actions);
    root.appendChild(modal);
  }

  function openWorkspaceModal() {
    const modal = doc.getElementById("onde-ws-modal");
    if (!modal) return;
    if (modal.getAttribute("data-open") === "true") {
      modal.removeAttribute("data-open");
      return;
    }
    modal.setAttribute("data-open", "true");
    const input = doc.getElementById("onde-ws-input");
    if (input) input.focus();
  }

  // ========================================================================
  // 5. Montage de la barre latérale façon Zen (navigation + URL + espaces + Paramètres)
  // ========================================================================
  function mountZenSidebar() {
    const sb = doc.getElementById("sidebar-main");
    if (!sb) return;

    // Zone haute : navigation + boutons discrets + barre d'adresse
    if (!doc.getElementById("onde-sidebar-top")) {
      const top = el("div", { id: "onde-sidebar-top" });
      const navRow = el("div", { id: "onde-sidebar-nav" });
      const navLeft = el("div", { id: "onde-nav-left" });
      const navRight = el("div", { id: "onde-nav-right" });

      // Déplacer Précédent, Suivant, Recharger dans la barre latérale
      for (const id of ["back-button", "forward-button", "stop-reload-button", "reload-button"]) {
        const node = doc.getElementById(id);
        if (node) navLeft.appendChild(node);
      }

      // Boutons Onde compacts + Menu principal (regroupe extensions, historique, etc.)
      const compactBtn = el("button", {
        id: "onde-compact-btn",
        class: "onde-icon-btn",
        title: "Mode compact — masquer la barre latérale (Ctrl+Alt+C)",
      });
      compactBtn.appendChild(svgIcon([
        ["rect", { x: "3", y: "3", width: "18", height: "18", rx: "3" }],
        ["path", { d: "M9 3v18" }],
        ["path", { d: "m15 15-3-3 3-3" }],
      ]));
      compactBtn.addEventListener("click", () => applyCompactMode(!compactMode));

      const splitBtn = el("button", {
        id: "onde-split-btn",
        class: "onde-icon-btn",
        title: "Écran partagé (Ctrl+Alt+S)",
      });
      splitBtn.appendChild(svgIcon([
        ["rect", { x: "3", y: "3", width: "18", height: "18", rx: "3" }],
        ["path", { d: "M12 3v18" }],
      ]));
      splitBtn.addEventListener("click", toggleSplitScreen);

      const themeBtn = el("button", {
        id: "onde-theme-btn",
        class: "onde-icon-btn",
        title: "Basculer thème clair / sombre",
      });
      themeBtn.addEventListener("click", () => applyTheme(currentTheme === "dark" ? "light" : "dark"));

      navRight.appendChild(compactBtn);
      navRight.appendChild(splitBtn);
      navRight.appendChild(themeBtn);

      const menuBtn = doc.getElementById("PanelUI-button");
      if (menuBtn) navRight.appendChild(menuBtn);

      navRow.appendChild(navLeft);
      navRow.appendChild(navRight);
      top.appendChild(navRow);

      // Déplacer la barre d'adresse dans la barre latérale
      const urlWrap = el("div", { id: "onde-sidebar-urlbar" });
      const urlbarContainer = doc.getElementById("urlbar-container");
      if (urlbarContainer) urlWrap.appendChild(urlbarContainer);
      top.appendChild(urlWrap);

      // En-tête discret d'espace actif
      const wsHeader = el("div", { id: "onde-ws-header" });
      wsHeader.appendChild(el("span", { id: "onde-ws-header-dot" }));
      wsHeader.appendChild(el("span", { id: "onde-ws-header-name", textContent: getActiveWorkspace().name }));
      top.appendChild(wsHeader);

      sb.insertBefore(top, sb.firstChild);
    }

    // Zone basse : uniquement Espaces de travail + Paramètres
    if (!doc.getElementById("onde-sidebar-bottom")) {
      const bottom = el("div", { id: "onde-sidebar-bottom" });
      const dock = el("div", { id: "onde-ws-dock" });
      const settingsBtn = el("button", {
        id: "onde-settings-btn",
        class: "onde-icon-btn",
        title: "Paramètres",
      });
      settingsBtn.appendChild(svgIcon([
        ["circle", { cx: "12", cy: "12", r: "3" }],
        ["path", { d: "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" }],
      ]));
      settingsBtn.addEventListener("click", () => {
        if (win.openPreferences) win.openPreferences();
        else if (win.gBrowser) win.gBrowser.selectedTab = win.gBrowser.addTrustedTab("about:preferences");
      });

      bottom.appendChild(dock);
      bottom.appendChild(settingsBtn);
      sb.appendChild(bottom);
    }

    setupWorkspaceModal();
    renderWorkspaceDock();
  }

  // ========================================================================
  // 6. Palette de commandes et onglets (Ctrl+K)
  // ========================================================================
  let paletteItems = [];
  let paletteIndex = 0;

  function buildPaletteItems(query) {
    const q = (query || "").trim().toLowerCase();
    const items = [];

    // Onglets ouverts (tous espaces confondus)
    if (win.gBrowser) {
      for (const tab of win.gBrowser.tabs) {
        const title = tab.label || "Onglet";
        const url = tab.linkedBrowser && tab.linkedBrowser.currentURI ? tab.linkedBrowser.currentURI.spec : "";
        const ws = workspaces.find((w) => w.id === tab.dataset.ondeWorkspace);
        if (!q || title.toLowerCase().includes(q) || url.toLowerCase().includes(q)) {
          items.push({
            label: title,
            badge: ws ? `Onglet · ${ws.name}` : "Onglet",
            run: () => {
              if (tab.dataset.ondeWorkspace && tab.dataset.ondeWorkspace !== activeWorkspaceId) {
                switchWorkspace(tab.dataset.ondeWorkspace);
              }
              win.gBrowser.selectedTab = tab;
            },
          });
        }
      }
    }

    // Espaces de travail
    for (const ws of workspaces) {
      if (!q || ws.name.toLowerCase().includes(q) || "espace".includes(q)) {
        items.push({
          label: `Espace : ${ws.name}`,
          badge: "Espace",
          run: () => switchWorkspace(ws.id),
        });
      }
    }

    // Commandes Onde
    const commands = [
      { label: compactMode ? "Quitter le mode compact" : "Activer le mode compact", badge: "Ctrl+Alt+C", run: () => applyCompactMode(!compactMode) },
      { label: splitTabs ? "Quitter l'écran partagé" : "Activer l'écran partagé", badge: "Ctrl+Alt+S", run: toggleSplitScreen },
      { label: currentTheme === "dark" ? "Passer en thème clair" : "Passer en thème sombre", badge: "Thème", run: () => applyTheme(currentTheme === "dark" ? "light" : "dark") },
      { label: "Nouvel onglet", badge: "Ctrl+T", run: () => { if (win.gBrowser) win.gBrowser.selectedTab = win.gBrowser.addTrustedTab("about:newtab"); } },
      { label: "Extensions et thèmes", badge: "Ctrl+Shift+A", run: () => { if (win.gBrowser) win.gBrowser.selectedTab = win.gBrowser.addTrustedTab("about:addons"); } },
      { label: "Paramètres", badge: "Onde", run: () => { if (win.gBrowser) win.gBrowser.selectedTab = win.gBrowser.addTrustedTab("about:preferences"); } },
    ];

    for (const cmd of commands) {
      if (!q || cmd.label.toLowerCase().includes(q) || cmd.badge.toLowerCase().includes(q)) {
        items.push(cmd);
      }
    }

    return items.slice(0, 12);
  }

  function renderPaletteList() {
    const list = doc.getElementById("onde-palette-list");
    if (!list) return;
    list.textContent = "";
    paletteItems.forEach((item, idx) => {
      const row = el("div", {
        class: "onde-palette-item",
        "data-selected": idx === paletteIndex ? "true" : "false",
      });
      row.appendChild(el("span", { textContent: item.label, style: "overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" }));
      row.appendChild(el("span", { class: "onde-palette-badge", textContent: item.badge }));
      row.addEventListener("click", () => {
        closePalette();
        item.run();
      });
      list.appendChild(row);
    });
  }

  function closePalette() {
    const bd = doc.getElementById("onde-palette-backdrop");
    if (bd) bd.removeAttribute("data-open");
  }

  function openPalette() {
    const bd = doc.getElementById("onde-palette-backdrop");
    const input = doc.getElementById("onde-palette-input");
    if (!bd || !input) return;
    bd.setAttribute("data-open", "true");
    input.value = "";
    paletteIndex = 0;
    paletteItems = buildPaletteItems("");
    renderPaletteList();
    input.focus();
  }

  function setupPalette() {
    if (doc.getElementById("onde-palette-backdrop")) return;
    const bd = el("div", { id: "onde-palette-backdrop" });
    const box = el("div", { id: "onde-palette" });
    const input = el("input", {
      id: "onde-palette-input",
      type: "text",
      placeholder: "Rechercher un onglet, un espace ou une commande…",
    });
    const list = el("div", { id: "onde-palette-list" });

    bd.addEventListener("click", (ev) => {
      if (ev.target === bd) closePalette();
    });
    input.addEventListener("input", () => {
      paletteIndex = 0;
      paletteItems = buildPaletteItems(input.value);
      renderPaletteList();
    });
    input.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        closePalette();
      } else if (ev.key === "ArrowDown") {
        ev.preventDefault();
        if (paletteItems.length) {
          paletteIndex = (paletteIndex + 1) % paletteItems.length;
          renderPaletteList();
        }
      } else if (ev.key === "ArrowUp") {
        ev.preventDefault();
        if (paletteItems.length) {
          paletteIndex = (paletteIndex - 1 + paletteItems.length) % paletteItems.length;
          renderPaletteList();
        }
      } else if (ev.key === "Enter") {
        ev.preventDefault();
        const item = paletteItems[paletteIndex];
        closePalette();
        if (item) item.run();
      }
    });

    box.appendChild(input);
    box.appendChild(list);
    bd.appendChild(box);
    root.appendChild(bd);
  }

  // ========================================================================
  // 7. Écouteurs d'onglets & raccourcis clavier
  // ========================================================================
  function bindEvents() {
    if (win.gBrowser && win.gBrowser.tabContainer) {
      win.gBrowser.tabContainer.addEventListener("TabOpen", (ev) => {
        const tab = ev.target;
        if (tab && !tab.dataset.ondeWorkspace) tab.dataset.ondeWorkspace = activeWorkspaceId;
      });

      win.gBrowser.tabContainer.addEventListener("TabSelect", () => {
        if (splitTabs) {
          const sel = win.gBrowser.selectedTab;
          if (!splitTabs.includes(sel)) clearSplitScreen();
          else updateSplitFocusHighlight();
        }
      });

      win.gBrowser.tabContainer.addEventListener("TabClose", (ev) => {
        if (splitTabs && splitTabs.includes(ev.target)) clearSplitScreen();
      });
    }

    win.addEventListener("keydown", (ev) => {
      if (ev.ctrlKey && !ev.altKey && !ev.shiftKey && ev.key.toLowerCase() === "k") {
        ev.preventDefault();
        ev.stopPropagation();
        const bd = doc.getElementById("onde-palette-backdrop");
        if (bd && bd.getAttribute("data-open") === "true") closePalette();
        else openPalette();
        return;
      }
      if (ev.ctrlKey && ev.altKey && !ev.shiftKey) {
        const k = ev.key.toLowerCase();
        if (k === "c") { ev.preventDefault(); applyCompactMode(!compactMode); }
        else if (k === "s") { ev.preventDefault(); toggleSplitScreen(); }
      }
    }, true);
  }

  // ========================================================================
  // Initialisation
  // ========================================================================
  try {
    mountZenSidebar();
    setupCompactHoverTrigger();
    setupPalette();
    applyTheme(currentTheme);
    applyCompactMode(compactMode);
    applyWorkspaceFilter(false);
    bindEvents();
  } catch (e) {
    console.error("[Onde] Erreur d'initialisation UI:", e);
  }
})(this);
