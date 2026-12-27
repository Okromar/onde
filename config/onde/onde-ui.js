// Onde Browser — Contrôleur d'interface (mode compact, espaces de travail, écran partagé, thèmes)
// Chargé automatiquement dans chaque fenêtre principale via onde.cfg.

(function initOndeUI(win) {
  if (!win || win.__ondeInitialized) return;
  win.__ondeInitialized = true;

  const doc = win.document;
  const root = doc.documentElement;
  if (!root || root.getAttribute("windowtype") !== "navigator:browser") return;

  const { Services } = ChromeUtils.importESModule("resource://gre/modules/Services.sys.mjs");
  const HTML_NS = "http://www.w3.org/1999/xhtml";

  const DEFAULT_WORKSPACES = [
    { id: "principal", name: "Principal", color: "#38bdf8" },
    { id: "travail", name: "Travail", color: "#8b5cf6" },
    { id: "perso", name: "Perso", color: "#10b981" },
    { id: "idees", name: "Idées", color: "#f59e0b" },
  ];

  const PALETTE = [
    "#38bdf8", "#8b5cf6", "#10b981", "#f59e0b",
    "#f43f5e", "#ec4899", "#14b8a6", "#6366f1",
  ];

  function getStrPref(name, fallback) {
    try {
      return Services.prefs.getStringPref(name, fallback);
    } catch {
      return fallback;
    }
  }

  function setStrPref(name, value) {
    try {
      Services.prefs.setStringPref(name, value);
    } catch {}
  }

  function getBoolPref(name, fallback) {
    try {
      return Services.prefs.getBoolPref(name, fallback);
    } catch {
      return fallback;
    }
  }

  function setBoolPref(name, value) {
    try {
      Services.prefs.setBoolPref(name, value);
    } catch {}
  }

  const SVG_NS = "http://www.w3.org/2000/svg";

  function el(tag, attrs = {}) {
    const node = doc.createElementNS(HTML_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "textContent") {
        node.textContent = v;
      } else {
        node.setAttribute(k, v);
      }
    }
    return node;
  }

  function svgIcon(shapes) {
    const svg = doc.createElementNS(SVG_NS, "svg");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    for (const [tag, attrs] of shapes) {
      const s = doc.createElementNS(SVG_NS, tag);
      for (const [k, v] of Object.entries(attrs)) {
        s.setAttribute(k, v);
      }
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
      // 0 = dark, 1 = light for web content & internal pages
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
          : svgIcon([
              ["path", { d: "M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" }],
            ])
      );
    }
  }

  // ========================================================================
  // 2. Mode Compact (masque la barre latérale, réapparaît au survol gauche)
  // ========================================================================
  let compactMode = getBoolPref("onde.compactMode", false);
  let peekTimer = null;

  function applyCompactMode(enabled) {
    compactMode = !!enabled;
    root.setAttribute("onde-compact", compactMode ? "true" : "false");
    setBoolPref("onde.compactMode", compactMode);
    const btn = doc.getElementById("onde-compact-btn");
    if (btn) {
      btn.setAttribute("data-active", compactMode ? "true" : "false");
    }
    if (!compactMode) {
      root.removeAttribute("onde-sidebar-peek");
    }
  }

  function setupCompactHoverTrigger() {
    if (doc.getElementById("onde-compact-trigger")) return;
    const trigger = el("div", { id: "onde-compact-trigger" });
    root.appendChild(trigger);

    const showPeek = () => {
      if (!compactMode) return;
      if (peekTimer) {
        win.clearTimeout(peekTimer);
        peekTimer = null;
      }
      root.setAttribute("onde-sidebar-peek", "true");
    };

    const scheduleHidePeek = () => {
      if (!compactMode) return;
      if (peekTimer) win.clearTimeout(peekTimer);
      peekTimer = win.setTimeout(() => {
        const sb = doc.getElementById("sidebar-main");
        const modal = doc.getElementById("onde-ws-modal");
        const hoveringSidebar = sb && sb.matches(":hover");
        const modalOpen = modal && modal.getAttribute("data-open") === "true";
        if (!hoveringSidebar && !modalOpen) {
          root.removeAttribute("onde-sidebar-peek");
        }
      }, 260);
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
  let splitTabs = null; // [leftTab, rightTab] or null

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
      if (panel) {
        panel.setAttribute("onde-split-active", t === active ? "true" : "false");
      }
    }
  }

  function clearSplitScreen() {
    const panelsContainer = doc.getElementById("tabbrowser-tabpanels");
    if (panelsContainer) {
      panelsContainer.removeAttribute("onde-split");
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

  function toggleSplitScreen() {
    if (!win.gBrowser) return;
    if (splitTabs) {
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
    panelsContainer.setAttribute("onde-split", "true");
    panelA.setAttribute("onde-split-pane", "left");
    panelB.setAttribute("onde-split-pane", "right");
    tabA.setAttribute("onde-split-tab", "true");
    tabB.setAttribute("onde-split-tab", "true");

    // Permettre de cliquer dans chaque moitié pour activer l'onglet correspondant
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
    let wsTabs = [];

    for (const tab of allTabs) {
      if (!tab.dataset.ondeWorkspace) {
        tab.dataset.ondeWorkspace = activeWorkspaceId;
      }
      const inCurrent = tab.dataset.ondeWorkspace === activeWorkspaceId;
      if (inCurrent) {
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
        // Déplacer les onglets de cet espace vers l'espace restant
        if (win.gBrowser) {
          for (const t of win.gBrowser.tabs) {
            if (t.dataset.ondeWorkspace === ws.id) {
              t.dataset.ondeWorkspace = fallbackId;
            }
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

  let selectedModalColor = PALETTE[0];

  function setupWorkspaceModal() {
    if (doc.getElementById("onde-ws-modal")) return;
    const modal = el("div", { id: "onde-ws-modal" });
    const title = el("div", {
      textContent: "Nouvel espace de travail",
      style: "font-weight:600;font-size:13px;",
    });
    const input = el("input", {
      id: "onde-ws-input",
      type: "text",
      placeholder: "Nom (ex: Études, Musique…)",
    });
    const colorsRow = el("div", { id: "onde-ws-colors" });

    for (const c of PALETTE) {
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

    const closeModal = () => {
      modal.removeAttribute("data-open");
      input.value = "";
    };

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
    modal.appendChild(title);
    modal.appendChild(input);
    modal.appendChild(colorsRow);
    modal.appendChild(actions);
    root.appendChild(modal);
  }

  function openWorkspaceModal() {
    const modal = doc.getElementById("onde-ws-modal");
    if (!modal) return;
    const isOpen = modal.getAttribute("data-open") === "true";
    if (isOpen) {
      modal.removeAttribute("data-open");
      return;
    }
    modal.setAttribute("data-open", "true");
    const input = doc.getElementById("onde-ws-input");
    if (input) input.focus();
  }

  function injectSidebarWorkspaceUI() {
    const sb = doc.getElementById("sidebar-main");
    if (!sb) return;

    if (!doc.getElementById("onde-ws-header")) {
      const header = el("div", { id: "onde-ws-header" });
      header.appendChild(el("span", { id: "onde-ws-header-dot" }));
      header.appendChild(el("span", { id: "onde-ws-header-name", textContent: getActiveWorkspace().name }));
      sb.insertBefore(header, sb.firstChild);
    }

    if (!doc.getElementById("onde-ws-dock")) {
      const dock = el("div", { id: "onde-ws-dock" });
      sb.appendChild(dock);
    }

    setupWorkspaceModal();
    renderWorkspaceDock();
  }

  // ========================================================================
  // 5. Boutons minimalistes dans la barre supérieure
  // ========================================================================
  function injectToolbarButtons() {
    const navTarget = doc.getElementById("nav-bar-customization-target") || doc.getElementById("nav-bar");
    if (!navTarget || doc.getElementById("onde-toolbar-controls")) return;

    const container = el("div", {
      id: "onde-toolbar-controls",
      style: "display:inline-flex;align-items:center;gap:2px;margin-inline:4px;",
    });

    // Mode compact
    const compactBtn = el("button", {
      id: "onde-compact-btn",
      class: "onde-toolbar-btn",
      title: "Mode compact — masquer la barre latérale (Ctrl+Alt+C)",
    });
    compactBtn.appendChild(
      svgIcon([
        ["rect", { x: "3", y: "3", width: "18", height: "18", rx: "3" }],
        ["path", { d: "M9 3v18" }],
        ["path", { d: "m15 15-3-3 3-3" }],
      ])
    );
    compactBtn.addEventListener("click", () => applyCompactMode(!compactMode));

    // Écran partagé
    const splitBtn = el("button", {
      id: "onde-split-btn",
      class: "onde-toolbar-btn",
      title: "Écran partagé entre deux onglets (Ctrl+Alt+S)",
    });
    splitBtn.appendChild(
      svgIcon([
        ["rect", { x: "3", y: "3", width: "18", height: "18", rx: "3" }],
        ["path", { d: "M12 3v18" }],
      ])
    );
    splitBtn.addEventListener("click", toggleSplitScreen);

    // Thème clair / sombre
    const themeBtn = el("button", {
      id: "onde-theme-btn",
      class: "onde-toolbar-btn",
      title: "Basculer thème clair / sombre",
    });
    themeBtn.addEventListener("click", () => applyTheme(currentTheme === "dark" ? "light" : "dark"));

    container.appendChild(compactBtn);
    container.appendChild(splitBtn);
    container.appendChild(themeBtn);

    const anchor = doc.getElementById("unified-extensions-button") || doc.getElementById("PanelUI-button");
    if (anchor && anchor.parentNode === navTarget) {
      navTarget.insertBefore(container, anchor);
    } else {
      navTarget.appendChild(container);
    }
  }

  // ========================================================================
  // 6. Écouteurs d'onglets & raccourcis clavier
  // ========================================================================
  function bindEvents() {
    if (win.gBrowser && win.gBrowser.tabContainer) {
      win.gBrowser.tabContainer.addEventListener("TabOpen", (ev) => {
        const tab = ev.target;
        if (tab && !tab.dataset.ondeWorkspace) {
          tab.dataset.ondeWorkspace = activeWorkspaceId;
        }
      });

      win.gBrowser.tabContainer.addEventListener("TabSelect", () => {
        if (splitTabs) {
          const sel = win.gBrowser.selectedTab;
          if (!splitTabs.includes(sel)) {
            clearSplitScreen();
          } else {
            updateSplitFocusHighlight();
          }
        }
      });

      win.gBrowser.tabContainer.addEventListener("TabClose", (ev) => {
        const tab = ev.target;
        if (splitTabs && splitTabs.includes(tab)) {
          clearSplitScreen();
        }
      });
    }

    win.addEventListener("keydown", (ev) => {
      if (ev.ctrlKey && ev.altKey && !ev.shiftKey) {
        const k = ev.key.toLowerCase();
        if (k === "c") {
          ev.preventDefault();
          applyCompactMode(!compactMode);
        } else if (k === "s") {
          ev.preventDefault();
          toggleSplitScreen();
        }
      }
    });
  }

  // ========================================================================
  // Initialisation
  // ========================================================================
  try {
    injectToolbarButtons();
    injectSidebarWorkspaceUI();
    setupCompactHoverTrigger();
    applyTheme(currentTheme);
    applyCompactMode(compactMode);
    applyWorkspaceFilter(false);
    bindEvents();
  } catch (e) {
    console.error("[Onde] Erreur d'initialisation UI:", e);
  }
})(this);
