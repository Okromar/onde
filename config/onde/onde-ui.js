// Onde Browser v0.4.0 — Contrôleur d'interface Zen
// - Barre d'adresse & navigation (← → ↻) dans la barre latérale (ou en haut / flottante)
// - Bas-gauche épuré : espaces de travail colorés (avec emoji & dégradé) + Personnaliser + Paramètres
// - Mode compact au survol (Ctrl+Alt+C), Écran partagé (Ctrl+Alt+S)
// - Graphe / Arbre d'historique façon Obsidian (Ctrl+Shift+H)
// - Panneau de personnalisation complet (Ctrl+Alt+P)
// - Palette de commandes et onglets (Ctrl+K)

(function initOndeUI(win) {
  if (!win || win.__ondeInitialized) return;
  win.__ondeInitialized = true;

  const doc = win.document;
  const root = doc.documentElement;
  if (!root || root.getAttribute("windowtype") !== "navigator:browser") return;

  const Services = win.Services || globalThis.Services;
  const HTML_NS = "http://www.w3.org/1999/xhtml";
  const SVG_NS = "http://www.w3.org/2000/svg";

  const DEFAULT_WORKSPACES = [
    { id: "principal", name: "Principal", emoji: "", color: "#38bdf8", gradient: false, color2: "#6366f1" },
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
  // 1. Synchronisation icône Thème
  // ========================================================================
  function syncThemeButton(resolvedTheme) {
    const btn = doc.getElementById("onde-theme-btn");
    if (!btn) return;
    btn.setAttribute("title", resolvedTheme === "dark" ? "Passer en thème clair" : "Passer en thème sombre");
    btn.textContent = "";
    btn.appendChild(
      resolvedTheme === "dark"
        ? svgIcon([
            ["circle", { cx: "12", cy: "12", r: "4" }],
            ["path", { d: "M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41" }],
          ])
        : svgIcon([["path", { d: "M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" }]])
    );
  }

  // ========================================================================
  // 2. Mode Compact (barre latérale masquée, revient au survol du bord)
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

    const canClosePeek = () => {
      const sb = doc.getElementById("onde-sidebar-shell") || doc.getElementById("sidebar-main");
      const modal = doc.getElementById("onde-ws-modal");
      const menu = doc.getElementById("onde-quick-menu");
      const urlbar = doc.getElementById("urlbar");
      const hoveringSidebar = sb && sb.matches(":hover");
      const modalOpen = modal && modal.getAttribute("data-open") === "true";
      const menuOpen = menu && menu.getAttribute("data-open") === "true";
      const urlbarOpen = urlbar && (urlbar.hasAttribute("open") || urlbar.hasAttribute("focused"));
      return !hoveringSidebar && !modalOpen && !menuOpen && !urlbarOpen;
    };

    const scheduleHidePeek = (delay = 220) => {
      if (!compactMode) return;
      if (peekTimer) win.clearTimeout(peekTimer);
      peekTimer = win.setTimeout(() => {
        if (canClosePeek()) {
          root.removeAttribute("onde-sidebar-peek");
        }
      }, delay);
    };

    trigger.addEventListener("mouseenter", showPeek);

    // Détection naturelle de proximité du bord (comme le mode compact de Zen)
    win.addEventListener("mousemove", (ev) => {
      if (!compactMode) return;
      const isRight = root.getAttribute("onde-sidebar-pos") === "right";
      const distFromEdge = isRight ? (win.innerWidth - ev.clientX) : ev.clientX;
      if (distFromEdge <= 14) {
        showPeek();
      } else if (root.getAttribute("onde-sidebar-peek") === "true") {
        const sbWidth = (doc.getElementById("onde-sidebar-shell")?.offsetWidth || 256) + 28;
        if (distFromEdge > sbWidth && canClosePeek()) {
          scheduleHidePeek(160);
        }
      }
    }, { passive: true });

    const sb = doc.getElementById("onde-sidebar-shell") || doc.getElementById("sidebar-main");
    if (sb) {
      sb.addEventListener("mouseenter", showPeek);
      sb.addEventListener("mouseleave", () => scheduleHidePeek(200));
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

  let splitDirection = "horizontal";

  function clearSplitScreen() {
    const panelsContainer = doc.getElementById("tabbrowser-tabpanels");
    if (panelsContainer) {
      panelsContainer.removeAttribute("onde-split");
      panelsContainer.removeAttribute("onde-split-dir");
    }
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

  function toggleSplitScreen(direction = "horizontal") {
    if (!win.gBrowser) return;
    if (splitTabs) {
      if (direction && direction !== splitDirection) {
        splitDirection = direction;
        const pc = doc.getElementById("tabbrowser-tabpanels");
        if (pc) pc.setAttribute("onde-split-dir", splitDirection);
        return;
      }
      clearSplitScreen();
      return;
    }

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
    splitDirection = direction === "vertical" ? "vertical" : "horizontal";
    panelsContainer.setAttribute("onde-split", "true");
    panelsContainer.setAttribute("onde-split-dir", splitDirection);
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
  // 4. Espaces de travail colorés (avec emoji & dégradé par espace)
  // ========================================================================
  function loadWorkspaces() {
    try {
      const raw = getStrPref("onde.workspaces", "");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_WORKSPACES.map((w) => Object.assign({}, w));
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

  function applyWorkspaceTheme(ws) {
    root.style.setProperty("--onde-accent", ws.color || "#38bdf8");
    root.style.setProperty("--onde-accent2", ws.color2 || "#6366f1");
    root.setAttribute("onde-gradient", ws.gradient ? "true" : "false");
    const headerName = doc.getElementById("onde-ws-header-name");
    if (headerName) headerName.textContent = (ws.emoji ? ws.emoji + " " : "") + ws.name;
  }

  function applyWorkspaceFilter(ensureTab = true) {
    if (!win.gBrowser) return;
    const ws = getActiveWorkspace();
    applyWorkspaceTheme(ws);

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

  function updateActiveWorkspace(patch) {
    const ws = getActiveWorkspace();
    Object.assign(ws, patch);
    saveWorkspaces(workspaces);
    applyWorkspaceTheme(ws);
    renderWorkspaceDock();
  }

  function renderWorkspaceDock() {
    const dock = doc.getElementById("onde-ws-dock");
    if (!dock) return;
    dock.textContent = "";

    for (const ws of workspaces) {
      const pill = el("button", {
        class: "onde-ws-pill",
        title: `${ws.emoji ? ws.emoji + " " : ""}${ws.name} (clic droit pour supprimer)`,
        "data-active": ws.id === activeWorkspaceId ? "true" : "false",
      });
      if (ws.emoji) {
        pill.appendChild(el("span", { textContent: ws.emoji, style: "font-size:12px;line-height:1;" }));
      } else {
        const dot = el("span", { class: "onde-ws-dot" });
        dot.style.background = ws.gradient && ws.color2
          ? `linear-gradient(135deg, ${ws.color}, ${ws.color2})`
          : ws.color;
        pill.appendChild(dot);
      }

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
  }

  let selectedModalColor = PALETTE_COLORS[0];

  function setupWorkspaceModal() {
    if (doc.getElementById("onde-ws-modal")) return;
    const modal = el("div", { id: "onde-ws-modal" });
    modal.appendChild(el("div", { textContent: "Nouvel espace de travail", style: "font-weight:600;font-size:13px;" }));

    const row = el("div", { style: "display:flex;gap:6px;" });
    const emojiInput = el("input", { id: "onde-ws-emoji", type: "text", placeholder: "🌊", style: "width:42px;text-align:center;" });
    const input = el("input", { id: "onde-ws-input", type: "text", placeholder: "Nom (ex: Études…)" });
    row.appendChild(emojiInput);
    row.appendChild(input);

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

    const closeModal = () => { modal.removeAttribute("data-open"); input.value = ""; emojiInput.value = ""; };
    const submit = () => {
      const name = input.value.trim();
      if (!name) return;
      const id = "ws-" + Date.now();
      workspaces.push({ id, name, emoji: emojiInput.value.trim(), color: selectedModalColor, gradient: false, color2: "#6366f1" });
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
    modal.appendChild(row);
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
  // 5. Repositionnement dynamique de la barre d'adresse
  // ========================================================================
  function repositionUrlbar(pos) {
    const urlbarContainer = doc.getElementById("urlbar-container");
    const sidebarSlot = doc.getElementById("onde-sidebar-urlbar");
    const topSlot = doc.getElementById("onde-top-urlbar");
    if (!urlbarContainer) return;

    if (pos === "top" || pos === "floating") {
      if (topSlot && urlbarContainer.parentNode !== topSlot) {
        topSlot.appendChild(urlbarContainer);
      }
    } else {
      if (sidebarSlot && urlbarContainer.parentNode !== sidebarSlot) {
        sidebarSlot.appendChild(urlbarContainer);
      }
    }
  }

  // ========================================================================
  // 5b. Tuiles Essentiels (en haut de la barre latérale, façon Zen)
  // ========================================================================
  const DEFAULT_ESSENTIALS = [];

  function loadEssentials() {
    try {
      const raw = getStrPref("onde.essentials", "");
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr;
      }
    } catch {}
    return DEFAULT_ESSENTIALS.slice();
  }

  let essentials = loadEssentials();

  function saveEssentials() {
    setStrPref("onde.essentials", JSON.stringify(essentials));
  }

  function addCurrentTabToEssentials() {
    if (!win.gBrowser || !win.gBrowser.selectedTab) return;
    const tab = win.gBrowser.selectedTab;
    const url = tab.linkedBrowser && tab.linkedBrowser.currentURI ? tab.linkedBrowser.currentURI.spec : "";
    if (!url || url.startsWith("about:") || url.startsWith("chrome:")) return;
    if (essentials.some((e) => e.url === url)) return;
    essentials.push({ name: tab.label || url, url });
    saveEssentials();
    renderEssentials();
  }

  function renderEssentials() {
    const grid = doc.getElementById("onde-essentials");
    if (!grid) return;
    grid.textContent = "";
    if (!essentials.length) {
      grid.setAttribute("data-empty", "true");
      return;
    }
    grid.removeAttribute("data-empty");

    essentials.forEach((item, idx) => {
      const tile = el("button", {
        class: "onde-essential-tile",
        title: `${item.name} (clic droit pour retirer)`,
      });
      let domain = "";
      try { domain = new URL(item.url).hostname; } catch {}
      const img = el("img", {
        class: "onde-essential-icon",
        src: domain ? `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(domain)}` : "",
        alt: "",
      });
      img.addEventListener("error", () => {
        img.remove();
        tile.textContent = (item.name || "?").charAt(0).toUpperCase();
      });
      tile.appendChild(img);

      tile.addEventListener("click", () => {
        if (!win.gBrowser) return;
        const existing = Array.from(win.gBrowser.tabs).find(
          (t) => t.linkedBrowser && t.linkedBrowser.currentURI && t.linkedBrowser.currentURI.spec.startsWith(item.url)
        );
        if (existing) {
          if (existing.dataset.ondeWorkspace && existing.dataset.ondeWorkspace !== activeWorkspaceId) {
            switchWorkspace(existing.dataset.ondeWorkspace);
          }
          win.gBrowser.selectedTab = existing;
        } else {
          win.gBrowser.selectedTab = win.gBrowser.addTrustedTab(item.url);
        }
      });

      tile.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        essentials.splice(idx, 1);
        saveEssentials();
        renderEssentials();
      });

      grid.appendChild(tile);
    });
  }

  const ONDE_NEWTAB_URL = "chrome://onde/content/newtab.html";
  const ONDE_SETTINGS_URL = "chrome://onde/content/settings.html";

  function openOndeNewTab() {
    if (!win.gBrowser) return null;
    const t = win.gBrowser.addTrustedTab(ONDE_NEWTAB_URL);
    t.dataset.ondeWorkspace = activeWorkspaceId;
    win.gBrowser.selectedTab = t;
    return t;
  }

  function openOndeSettings() {
    if (!win.gBrowser) return;
    const existing = Array.from(win.gBrowser.tabs).find(
      (t) => t.linkedBrowser && t.linkedBrowser.currentURI && t.linkedBrowser.currentURI.spec.startsWith(ONDE_SETTINGS_URL)
    );
    if (existing) {
      win.gBrowser.selectedTab = existing;
    } else {
      const t = win.gBrowser.addTrustedTab(ONDE_SETTINGS_URL);
      t.dataset.ondeWorkspace = activeWorkspaceId;
      win.gBrowser.selectedTab = t;
    }
  }

  function clearWorkspaceTabs() {
    if (!win.gBrowser) return;
    const toClose = Array.from(win.gBrowser.tabs).filter(
      (t) =>
        t.dataset.ondeWorkspace === activeWorkspaceId &&
        !t.pinned &&
        !t.closing
    );
    if (toClose.length === 0) return;
    openOndeNewTab();
    for (const t of toClose) {
      try { win.gBrowser.removeTab(t); } catch {}
    }
  }

  function shortenUrlbarPlaceholder() {
    try {
      const input = doc.getElementById("urlbar-input") || doc.querySelector("#urlbar input");
      if (!input) return;
      input.setAttribute("placeholder", "Rechercher");
      if (!input.__ondePlaceholderObs) {
        input.__ondePlaceholderObs = new win.MutationObserver(() => {
          if (input.getAttribute("placeholder") !== "Rechercher") {
            input.setAttribute("placeholder", "Rechercher");
          }
        });
        input.__ondePlaceholderObs.observe(input, { attributes: true, attributeFilter: ["placeholder"] });
      }
    } catch {}
  }

  function setupQuickMenu() {
    if (doc.getElementById("onde-quick-menu")) return;
    const menu = el("div", { id: "onde-quick-menu" });

    const items = [
      { label: "Basculer thème clair / sombre", run: () => { if (win.OndeCustomizer) win.OndeCustomizer.toggleThemeQuick(); } },
      { label: "Arbre d'historique (Obsidian)", hint: "Ctrl+Shift+H", run: () => { if (win.OndeHistoryGraph) win.OndeHistoryGraph.open(); } },
      { label: "Personnaliser le style…", hint: "Ctrl+Alt+P", run: () => { if (win.OndeCustomizer) win.OndeCustomizer.open(); } },
      { label: "Paramètres d'Onde", run: openOndeSettings },
      { sep: true },
      { label: "Épingler l'onglet aux Essentiels", run: addCurrentTabToEssentials },
      { label: "Extensions (uBlock Origin…)", run: () => { if (win.gBrowser) win.gBrowser.selectedTab = win.gBrowser.addTrustedTab("about:addons"); } },
      { label: "Menu navigateur complet…", run: (ev) => {
        const panelBtn = doc.getElementById("PanelUI-button");
        if (win.PanelUI && win.PanelUI.show) win.PanelUI.show();
        else if (panelBtn) panelBtn.click();
      }},
    ];

    for (const it of items) {
      if (it.sep) {
        menu.appendChild(el("div", { class: "onde-qmenu-sep" }));
        continue;
      }
      const btn = el("button", { class: "onde-qmenu-item" });
      btn.appendChild(el("span", { textContent: it.label }));
      if (it.hint) btn.appendChild(el("span", { class: "onde-qmenu-hint", textContent: it.hint }));
      btn.addEventListener("click", (ev) => {
        menu.removeAttribute("data-open");
        it.run(ev);
      });
      menu.appendChild(btn);
    }

    doc.addEventListener("mousedown", (ev) => {
      if (menu.getAttribute("data-open") === "true" && !menu.contains(ev.target) && ev.target.id !== "onde-menu-btn") {
        menu.removeAttribute("data-open");
      }
    });

    root.appendChild(menu);
  }

  // ========================================================================
  // 6. Montage de la barre latérale façon Zen (épurée & équilibrée)
  // ========================================================================
  function mountZenSidebar() {
    const browserBox = doc.getElementById("browser");
    if (!browserBox) return;

    const navBar = doc.getElementById("nav-bar");
    if (navBar && !doc.getElementById("onde-top-urlbar")) {
      const topSlot = el("div", { id: "onde-top-urlbar" });
      navBar.insertBefore(topSlot, navBar.firstChild);
    }

    let shell = doc.getElementById("onde-sidebar-shell");
    if (!shell) {
      shell = el("div", { id: "onde-sidebar-shell" });
      browserBox.insertBefore(shell, browserBox.firstChild);
    }

    if (!doc.getElementById("onde-sidebar-top")) {
      const top = el("div", { id: "onde-sidebar-top" });
      const navRow = el("div", { id: "onde-sidebar-nav" });
      const navLeft = el("div", { id: "onde-nav-left" });
      const navRight = el("div", { id: "onde-nav-right" });

      for (const id of ["back-button", "forward-button", "stop-reload-button", "reload-button"]) {
        const node = doc.getElementById(id);
        if (node) navLeft.appendChild(node);
      }

      // En haut à droite : seulement Barre latérale (mode compact), Écran partagé, et Menu ☰
      const compactBtn = el("button", {
        id: "onde-compact-btn",
        class: "onde-icon-btn",
        title: "Mode compact au survol (Ctrl+Alt+C)",
      });
      compactBtn.appendChild(svgIcon([
        ["rect", { x: "3", y: "3", width: "18", height: "18", rx: "3" }],
        ["path", { d: "M9 3v18" }],
      ]));
      compactBtn.addEventListener("click", () => applyCompactMode(!compactMode));

      const splitBtn = el("button", {
        id: "onde-split-btn",
        class: "onde-icon-btn",
        title: "Écran partagé (clic : côte à côte · clic droit : haut/bas · Ctrl+Alt+S)",
      });
      splitBtn.appendChild(svgIcon([
        ["rect", { x: "3", y: "3", width: "18", height: "18", rx: "3" }],
        ["path", { d: "M12 3v18" }],
      ]));
      splitBtn.addEventListener("click", () => toggleSplitScreen("horizontal"));
      splitBtn.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        toggleSplitScreen("vertical");
      });

      const menuBtn = el("button", {
        id: "onde-menu-btn",
        class: "onde-icon-btn",
        title: "Menu Onde (Thème, Graphe Obsidian, Extensions…)",
      });
      menuBtn.appendChild(svgIcon([
        ["path", { d: "M4 7h16M4 12h16M4 17h16" }],
      ]));
      menuBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const qm = doc.getElementById("onde-quick-menu");
        if (!qm) return;
        if (qm.getAttribute("data-open") === "true") {
          qm.removeAttribute("data-open");
        } else {
          const r = menuBtn.getBoundingClientRect();
          qm.style.top = `${Math.round(r.bottom + 6)}px`;
          qm.style.left = `${Math.max(8, Math.round(r.left - 140))}px`;
          qm.setAttribute("data-open", "true");
        }
      });

      navRight.appendChild(compactBtn);
      navRight.appendChild(splitBtn);
      navRight.appendChild(menuBtn);

      navRow.appendChild(navLeft);
      navRow.appendChild(navRight);
      top.appendChild(navRow);

      const urlWrap = el("div", { id: "onde-sidebar-urlbar" });
      const urlbarContainer = doc.getElementById("urlbar-container");
      if (urlbarContainer) urlWrap.appendChild(urlbarContainer);
      top.appendChild(urlWrap);

      // Grille d'Essentiels (masquée tant que vide)
      const essentialsGrid = el("div", { id: "onde-essentials", "data-empty": "true" });
      top.appendChild(essentialsGrid);

      // En-tête de l'espace actif + actions lisibles uniquement au survol
      const wsSection = el("div", { id: "onde-ws-section" });
      const wsHeader = el("div", { id: "onde-ws-header" });
      const wsLeft = el("div", { style: "display:flex;align-items:center;gap:8px;min-width:0;" });
      wsLeft.appendChild(el("span", { id: "onde-ws-header-dot" }));
      wsLeft.appendChild(el("span", { id: "onde-ws-header-name", textContent: getActiveWorkspace().name }));

      const hoverActions = el("div", { id: "onde-ws-hover-actions" });
      const clearBtn = el("button", {
        id: "onde-clear-tabs-btn",
        class: "onde-hover-action-btn",
        title: "Fermer les onglets non épinglés de cet espace",
        textContent: "Fermer les onglets",
      });
      clearBtn.addEventListener("click", clearWorkspaceTabs);
      hoverActions.appendChild(clearBtn);

      wsHeader.appendChild(wsLeft);
      wsHeader.appendChild(hoverActions);
      wsSection.appendChild(wsHeader);
      wsSection.appendChild(el("div", { class: "onde-divider-line" }));
      top.appendChild(wsSection);

      shell.appendChild(top);
    }

    const nativeSidebar =
      doc.getElementById("sidebar-main") ||
      doc.querySelector("sidebar-main") ||
      doc.getElementById("vertical-tabs");
    if (nativeSidebar && nativeSidebar.parentNode !== shell) {
      shell.appendChild(nativeSidebar);
    }

    // Bouton clair "+ Nouvel onglet" juste sous la liste d'onglets
    if (!doc.getElementById("onde-newtab-row")) {
      const ntBtn = el("button", {
        id: "onde-newtab-row",
        title: "Ouvrir un nouvel onglet (Ctrl+T)",
      });
      ntBtn.appendChild(svgIcon([["path", { d: "M12 5v14M5 12h14" }]], 15));
      ntBtn.appendChild(el("span", { textContent: "Nouvel onglet" }));
      ntBtn.addEventListener("click", openOndeNewTab);
      shell.appendChild(ntBtn);
    }

    // Barre inférieure centrée avec grille 3 colonnes : [Paramètres] — [Pastilles centrées] — [+]
    if (!doc.getElementById("onde-sidebar-bottom")) {
      const bottom = el("div", { id: "onde-sidebar-bottom" });
      const leftSlot = el("div", { class: "onde-bottom-side onde-bottom-left" });
      const dock = el("div", { id: "onde-ws-dock" });
      const rightSlot = el("div", { class: "onde-bottom-side onde-bottom-right" });

      const settingsBtn = el("button", {
        id: "onde-settings-btn",
        class: "onde-icon-btn",
        title: "Paramètres d'Onde (clic droit : personnalisation rapide)",
      });
      settingsBtn.appendChild(svgIcon([
        ["circle", { cx: "12", cy: "12", r: "3" }],
        ["path", { d: "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" }],
      ]));
      settingsBtn.addEventListener("click", openOndeSettings);
      settingsBtn.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        if (win.OndeCustomizer) win.OndeCustomizer.open();
      });

      const addWsBtn = el("button", {
        id: "onde-ws-add-right",
        class: "onde-icon-btn",
        title: "Créer un nouvel espace de travail",
      });
      addWsBtn.appendChild(svgIcon([["path", { d: "M12 5v14M5 12h14" }]], 15));
      addWsBtn.addEventListener("click", openWorkspaceModal);

      leftSlot.appendChild(settingsBtn);
      rightSlot.appendChild(addWsBtn);
      bottom.appendChild(leftSlot);
      bottom.appendChild(dock);
      bottom.appendChild(rightSlot);
      shell.appendChild(bottom);
    }

    setupQuickMenu();
    setupWorkspaceModal();
    shortenUrlbarPlaceholder();
    renderEssentials();
    renderWorkspaceDock();
  }

  // ========================================================================
  // 7. Palette de commandes et onglets (Ctrl+K)
  // ========================================================================
  let paletteItems = [];
  let paletteIndex = 0;

  function buildPaletteItems(query) {
    const q = (query || "").trim().toLowerCase();
    const items = [];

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

    for (const ws of workspaces) {
      if (!q || ws.name.toLowerCase().includes(q) || "espace".includes(q)) {
        items.push({
          label: `Espace : ${ws.emoji ? ws.emoji + " " : ""}${ws.name}`,
          badge: "Espace",
          run: () => switchWorkspace(ws.id),
        });
      }
    }

    const commands = [
      { label: "Arbre & Graphe d'historique (Obsidian)", badge: "Ctrl+Shift+H", run: () => { if (win.OndeHistoryGraph) win.OndeHistoryGraph.open(); } },
      { label: "Personnaliser Onde (couleurs, disposition, styles)", badge: "Ctrl+Alt+P", run: () => { if (win.OndeCustomizer) win.OndeCustomizer.open(); } },
      { label: compactMode ? "Quitter le mode compact" : "Activer le mode compact", badge: "Ctrl+Alt+C", run: () => applyCompactMode(!compactMode) },
      { label: splitTabs ? "Quitter l'écran partagé" : "Écran partagé côte à côte", badge: "Ctrl+Alt+S", run: () => toggleSplitScreen("horizontal") },
      { label: "Écran partagé haut / bas", badge: "Split V", run: () => toggleSplitScreen("vertical") },
      { label: "Basculer thème clair / sombre", badge: "Thème", run: () => { if (win.OndeCustomizer) win.OndeCustomizer.toggleThemeQuick(); } },
      { label: "Nouvel onglet", badge: "Ctrl+T", run: openOndeNewTab },
      { label: "Extensions et thèmes", badge: "Ctrl+Shift+A", run: () => { if (win.gBrowser) win.gBrowser.selectedTab = win.gBrowser.addTrustedTab("about:addons"); } },
      { label: "Paramètres d'Onde", badge: "Onde", run: openOndeSettings },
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
      row.addEventListener("click", () => { closePalette(); item.run(); });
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
      placeholder: "Rechercher un onglet, l'historique Obsidian ou une commande…",
    });
    const list = el("div", { id: "onde-palette-list" });

    bd.addEventListener("click", (ev) => { if (ev.target === bd) closePalette(); });
    input.addEventListener("input", () => {
      paletteIndex = 0;
      paletteItems = buildPaletteItems(input.value);
      renderPaletteList();
    });
    input.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") { ev.preventDefault(); closePalette(); }
      else if (ev.key === "ArrowDown" && paletteItems.length) {
        ev.preventDefault();
        paletteIndex = (paletteIndex + 1) % paletteItems.length;
        renderPaletteList();
      } else if (ev.key === "ArrowUp" && paletteItems.length) {
        ev.preventDefault();
        paletteIndex = (paletteIndex - 1 + paletteItems.length) % paletteItems.length;
        renderPaletteList();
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
  // 8. Renommage d'onglet par double-clic + MRU + Raccourcis clavier
  // ========================================================================
  const tabMruStack = [];

  function recordTabFocus(tab) {
    if (!tab) return;
    const idx = tabMruStack.indexOf(tab);
    if (idx !== -1) tabMruStack.splice(idx, 1);
    tabMruStack.push(tab);
  }

  function startInlineTabRename(tab) {
    if (!tab) return;
    const labelEl = tab.querySelector(".tab-label");
    if (!labelEl || labelEl.parentNode.querySelector(".onde-tab-rename-input")) return;

    const orig = tab.dataset.ondeCustomTitle || tab.label || "";
    const input = el("input", {
      type: "text",
      class: "onde-tab-rename-input",
      value: orig,
    });

    labelEl.style.display = "none";
    labelEl.parentNode.insertBefore(input, labelEl);
    input.focus();
    input.select();

    const finish = (commit) => {
      if (!input.parentNode) return;
      const val = input.value.trim();
      input.remove();
      labelEl.style.display = "";
      if (!commit) return;
      if (val) {
        tab.dataset.ondeCustomTitle = val;
        tab.setAttribute("label", val);
        labelEl.textContent = val;
      } else {
        delete tab.dataset.ondeCustomTitle;
        if (tab.linkedBrowser && tab.linkedBrowser.contentTitle) {
          tab.setAttribute("label", tab.linkedBrowser.contentTitle);
        }
      }
    };

    input.addEventListener("blur", () => finish(true));
    input.addEventListener("keydown", (ev) => {
      ev.stopPropagation();
      if (ev.key === "Enter") { ev.preventDefault(); finish(true); }
      else if (ev.key === "Escape") { ev.preventDefault(); finish(false); }
    });
  }

  function hideNativeSidebarFooterGear() {
    try {
      const sb = doc.getElementById("sidebar-main") || doc.querySelector("sidebar-main");
      if (sb && sb.shadowRoot && !sb.shadowRoot.getElementById("onde-hide-gear-style")) {
        const st = doc.createElementNS(HTML_NS, "style");
        st.id = "onde-hide-gear-style";
        st.textContent = `.bottom-actions, .tools-and-extensions, moz-button[view="viewCustomizeSidebar"], .customize-button, #tabs-newtab-button, #vertical-tabs-newtab-button { display: none !important; }`;
        sb.shadowRoot.appendChild(st);
      }
    } catch {}
  }

  function redirectAboutNewTab(tab) {
    try {
      const br = tab && tab.linkedBrowser;
      if (!br || !br.currentURI) return;
      const spec = br.currentURI.spec;
      if (spec === "about:newtab" || spec === "about:home") {
        br.loadURI(Services.io.newURI(ONDE_NEWTAB_URL), {
          triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
        });
      }
    } catch {}
  }

  function bindEvents() {
    if (win.gBrowser && win.gBrowser.tabContainer) {
      if (win.gBrowser.selectedTab) {
        recordTabFocus(win.gBrowser.selectedTab);
        redirectAboutNewTab(win.gBrowser.selectedTab);
      }

      win.gBrowser.tabContainer.addEventListener("TabOpen", (ev) => {
        const tab = ev.target;
        if (tab && !tab.dataset.ondeWorkspace) tab.dataset.ondeWorkspace = activeWorkspaceId;
        win.setTimeout(() => redirectAboutNewTab(tab), 40);
      });

      win.gBrowser.tabContainer.addEventListener("TabSelect", () => {
        const sel = win.gBrowser.selectedTab;
        recordTabFocus(sel);
        if (splitTabs) {
          if (!splitTabs.includes(sel)) clearSplitScreen();
          else updateSplitFocusHighlight();
        }
      });

      win.gBrowser.tabContainer.addEventListener("TabClose", (ev) => {
        const closed = ev.target;
        const idx = tabMruStack.indexOf(closed);
        if (idx !== -1) tabMruStack.splice(idx, 1);

        if (splitTabs && splitTabs.includes(closed)) clearSplitScreen();

        // Retour au dernier onglet consulté (MRU) dans le même espace
        if (closed === win.gBrowser.selectedTab) {
          for (let i = tabMruStack.length - 1; i >= 0; i--) {
            const candidate = tabMruStack[i];
            if (
              candidate &&
              candidate !== closed &&
              !candidate.closing &&
              candidate.parentNode &&
              candidate.getAttribute("onde-ws-hidden") !== "true"
            ) {
              win.setTimeout(() => {
                if (candidate.parentNode && !candidate.closing) {
                  win.gBrowser.selectedTab = candidate;
                }
              }, 0);
              break;
            }
          }
        }
      });

      // Maintenir le titre personnalisé si l'onglet recharge
      win.gBrowser.tabContainer.addEventListener("TabAttrModified", (ev) => {
        const tab = ev.target;
        if (tab && tab.dataset.ondeCustomTitle && tab.getAttribute("label") !== tab.dataset.ondeCustomTitle) {
          tab.setAttribute("label", tab.dataset.ondeCustomTitle);
        }
      });

      // Double-clic sur un onglet pour le renommer
      win.gBrowser.tabContainer.addEventListener("dblclick", (ev) => {
        const tab = ev.target && ev.target.closest ? ev.target.closest(".tabbrowser-tab") : null;
        if (tab && !ev.target.closest(".tab-close-button")) {
          ev.preventDefault();
          ev.stopPropagation();
          startInlineTabRename(tab);
        }
      });
    }

    win.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        if (win.OndeHistoryGraph && win.OndeHistoryGraph.isOpen()) {
          ev.preventDefault();
          win.OndeHistoryGraph.close();
          return;
        }
        if (win.OndeCustomizer && win.OndeCustomizer.isOpen()) {
          ev.preventDefault();
          win.OndeCustomizer.close();
          return;
        }
      }
      // Alt+1 à Alt+9 : changer d'espace de travail instantanément
      if (ev.altKey && !ev.ctrlKey && !ev.shiftKey && ev.key >= "1" && ev.key <= "9") {
        const idx = parseInt(ev.key, 10) - 1;
        if (workspaces[idx]) {
          ev.preventDefault();
          switchWorkspace(workspaces[idx].id);
          return;
        }
      }
      if (ev.ctrlKey && !ev.altKey && !ev.shiftKey && ev.key.toLowerCase() === "k") {
        ev.preventDefault();
        ev.stopPropagation();
        const bd = doc.getElementById("onde-palette-backdrop");
        if (bd && bd.getAttribute("data-open") === "true") closePalette();
        else openPalette();
        return;
      }
      if (ev.ctrlKey && ev.shiftKey && !ev.altKey && ev.key.toLowerCase() === "h") {
        ev.preventDefault();
        ev.stopPropagation();
        if (win.OndeHistoryGraph) {
          if (win.OndeHistoryGraph.isOpen()) win.OndeHistoryGraph.close();
          else win.OndeHistoryGraph.open();
        }
        return;
      }
      if (ev.ctrlKey && ev.altKey && !ev.shiftKey) {
        const k = ev.key.toLowerCase();
        if (k === "c") { ev.preventDefault(); applyCompactMode(!compactMode); }
        else if (k === "s") { ev.preventDefault(); toggleSplitScreen("horizontal"); }
        else if (k === "p") {
          ev.preventDefault();
          if (win.OndeCustomizer) {
            if (win.OndeCustomizer.isOpen()) win.OndeCustomizer.close();
            else win.OndeCustomizer.open();
          }
        }
      }
    }, true);
  }

  // Exposer l'API OndeUI pour le panneau de personnalisation
  win.OndeUI = {
    getWorkspaces: () => workspaces,
    setWorkspaces: (list) => {
      workspaces = list;
      saveWorkspaces(workspaces);
      if (!workspaces.some((w) => w.id === activeWorkspaceId)) activeWorkspaceId = workspaces[0].id;
      applyWorkspaceFilter(false);
    },
    getActiveWorkspace,
    updateActiveWorkspace,
    repositionUrlbar,
    syncThemeButton,
    setCompactMode: applyCompactMode,
    openSettings: openOndeSettings,
  };

  try {
    // S'assurer que la barre latérale d'onglets verticaux est bien dépliée (titres visibles)
    try {
      if (win.SidebarController) {
        if (win.SidebarController.updateUIState) {
          win.SidebarController.updateUIState({ launcherExpanded: true, sidebarExpanded: true });
        }
        if (win.SidebarController.sidebarMain) {
          win.SidebarController.sidebarMain.expanded = true;
        }
      }
      const sbEl = doc.getElementById("sidebar-main") || doc.querySelector("sidebar-main");
      if (sbEl) {
        sbEl.setAttribute("expanded", "true");
        if ("expanded" in sbEl) sbEl.expanded = true;
      }
    } catch {}

    mountZenSidebar();
    hideNativeSidebarFooterGear();
    setupCompactHoverTrigger();
    setupPalette();
    applyCompactMode(compactMode);
    applyWorkspaceFilter(false);
    if (win.OndeCustomizer) win.OndeCustomizer.applyConfig();
    bindEvents();

    const hasSidebar = !!doc.getElementById("onde-sidebar-top");
    const hasUrlbar = !!doc.querySelector("#onde-sidebar-urlbar #urlbar-container, #onde-top-urlbar #urlbar-container");
    if (hasSidebar && hasUrlbar) {
      root.setAttribute("onde-ui-ready", "true");
    }

    // Journal de vérification pour le test automatique CI
    try {
      const env = Cc["@mozilla.org/process/environment;1"].getService(Ci.nsIEnvironment);
      const uiLog = env.get("ONDE_UI_LOG");
      if (uiLog) {
        const lf = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
        lf.initWithPath(uiLog);
        const st = Cc["@mozilla.org/network/file-output-stream;1"].createInstance(Ci.nsIFileOutputStream);
        st.init(lf, 0x02 | 0x08 | 0x20, 0o644, 0);
        const line = `UI_OK:sidebar=${hasSidebar},urlbar=${hasUrlbar},graph=${!!win.OndeHistoryGraph},customizer=${!!win.OndeCustomizer}\n`;
        st.write(line, line.length);
        st.close();
      }
    } catch {}
  } catch (e) {
    console.error("[Onde] Erreur d'initialisation UI:", e);
  }
})(this);
