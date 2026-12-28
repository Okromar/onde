// Onde Browser v0.8.0 — Interface « Zen classique »
// - Barre du haut (38 px) de gauche à droite : accueil, barre latérale, historique,
//   téléchargements, réglages, nouvel onglet, retour, avancer, recharger,
//   adresse (tout l'espace restant), menu, boutons de fenêtre (— □ ×).
//   Icônes de 16 px dans des zones cliquables de 30 px.
// - Barre latérale (240 px) : épinglés, dossiers, séparateur « Effacer »,
//   onglets temporaires (36 px, rayon 8 px, ligne entière active), et en bas les espaces et le « + ».
// - Historique intégré directement dans la barre latérale (même largeur 240 px que les onglets).

(function initOndeUI(win) {
  if (!win || win.__ondeInitialized) return;
  win.__ondeInitialized = true;

  const doc = win.document;
  const root = doc.documentElement;
  if (!root || root.getAttribute("windowtype") !== "navigator:browser") return;

  const Services = win.Services || globalThis.Services;
  const HTML_NS = "http://www.w3.org/1999/xhtml";
  const SVG_NS = "http://www.w3.org/2000/svg";

  const ONDE_NEWTAB_URL = "chrome://onde/content/newtab.html";
  const ONDE_SETTINGS_URL = "chrome://onde/content/settings.html";

  const DEFAULT_WORKSPACES = [
    { id: "principal", name: "Principal", emoji: "", color: "#2b2a2a", gradient: false, color2: "#626262" },
  ];

  const PALETTE_COLORS = [
    "#2b2a2a", "#38bdf8", "#8b5cf6", "#10b981",
    "#f59e0b", "#f43f5e", "#14b8a6", "#6366f1",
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

  function svgIcon(shapes, size = 16) {
    const svg = doc.createElementNS(SVG_NS, "svg");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.9");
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
  // 1. Mode Compact / Masquage de la barre latérale (revient au survol du bord)
  // ========================================================================
  let compactMode = getBoolPref("onde.compactMode", false);
  let peekTimer = null;

  function applyCompactMode(enabled) {
    compactMode = !!enabled;
    root.setAttribute("onde-compact", compactMode ? "true" : "false");
    setBoolPref("onde.compactMode", compactMode);
    const btn = doc.getElementById("onde-compact-btn");
    if (btn) btn.setAttribute("data-active", compactMode ? "false" : "true");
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
      const sb = doc.getElementById("onde-sidebar-shell");
      const wsModal = doc.getElementById("onde-ws-modal");
      const folderModal = doc.getElementById("onde-folder-modal");
      const hoveringSidebar = sb && sb.matches(":hover");
      const wsOpen = wsModal && wsModal.getAttribute("data-open") === "true";
      const folderOpen = folderModal && folderModal.getAttribute("data-open") === "true";
      return !hoveringSidebar && !wsOpen && !folderOpen;
    };

    const scheduleHidePeek = (delay = 200) => {
      if (!compactMode) return;
      if (peekTimer) win.clearTimeout(peekTimer);
      peekTimer = win.setTimeout(() => {
        if (canClosePeek()) root.removeAttribute("onde-sidebar-peek");
      }, delay);
    };

    trigger.addEventListener("mouseenter", showPeek);

    win.addEventListener("mousemove", (ev) => {
      if (!compactMode) return;
      // Ne pas déclencher pendant qu'on survole la barre haute de 38 px
      if (ev.clientY < 38 && root.getAttribute("onde-sidebar-peek") !== "true") return;
      const isRight = root.getAttribute("onde-sidebar-pos") === "right";
      const distFromEdge = isRight ? (win.innerWidth - ev.clientX) : ev.clientX;
      if (distFromEdge <= 12) {
        showPeek();
      } else if (root.getAttribute("onde-sidebar-peek") === "true") {
        const sbWidth = (doc.getElementById("onde-sidebar-shell")?.offsetWidth || 240) + 24;
        if (distFromEdge > sbWidth && canClosePeek()) {
          scheduleHidePeek(160);
        }
      }
    }, { passive: true });

    const sb = doc.getElementById("onde-sidebar-shell");
    if (sb) {
      sb.addEventListener("mouseenter", showPeek);
      sb.addEventListener("mouseleave", () => scheduleHidePeek(180));
    }
  }

  // ========================================================================
  // 2. Écran partagé entre deux onglets (Split Screen)
  // ========================================================================
  let splitTabs = null;
  let splitDirection = "horizontal";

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
      tabB = win.gBrowser.addTrustedTab(ONDE_NEWTAB_URL, { inBackground: true });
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
  }

  // ========================================================================
  // 3. Espaces de travail (en bas de la barre latérale + « + »)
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
    root.style.setProperty("--onde-accent", ws.color || "#2b2a2a");
    root.style.setProperty("--onde-accent2", ws.color2 || "#626262");
    root.setAttribute("onde-gradient", ws.gradient ? "true" : "false");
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
      const fresh = win.gBrowser.addTrustedTab(ONDE_NEWTAB_URL);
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

    renderPinnedSection();
    renderFoldersSection();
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
        title: `${ws.emoji ? ws.emoji + " " : ""}${ws.name}${workspaces.length > 1 ? " (clic droit pour supprimer)" : ""}`,
        "data-active": ws.id === activeWorkspaceId ? "true" : "false",
      });
      if (ws.emoji) {
        pill.appendChild(el("span", { textContent: ws.emoji, style: "font-size:13px;line-height:1;" }));
      } else {
        const dot = el("span", { class: "onde-ws-dot" });
        dot.style.background = ws.gradient && ws.color2
          ? `linear-gradient(135deg, ${ws.color}, ${ws.color2})`
          : (ws.color || "#2b2a2a");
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
    modal.appendChild(el("div", { textContent: "Nouvel espace", style: "font-weight:600;font-size:13px;" }));

    const row = el("div", { style: "display:flex;gap:6px;" });
    const emojiInput = el("input", { id: "onde-ws-emoji", type: "text", placeholder: "🌊", style: "width:42px;text-align:center;" });
    const input = el("input", { id: "onde-ws-input", type: "text", placeholder: "Nom de l'espace…" });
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
      workspaces.push({ id, name, emoji: emojiInput.value.trim(), color: selectedModalColor, gradient: false, color2: "#626262" });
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
  // 4. Épinglés & Dossiers dans la barre latérale (240 px)
  // ========================================================================
  function loadEssentials() {
    try {
      const raw = getStrPref("onde.essentials", "");
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr;
      }
    } catch {}
    return [];
  }

  let essentials = loadEssentials();

  function saveEssentials() {
    setStrPref("onde.essentials", JSON.stringify(essentials));
  }

  function loadFolders() {
    try {
      const raw = getStrPref("onde.folders", "");
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr;
      }
    } catch {}
    return [];
  }

  let folders = loadFolders();

  function saveFolders() {
    setStrPref("onde.folders", JSON.stringify(folders));
  }

  function makeGlobeSvg() {
    return svgIcon([
      ["circle", { cx: "12", cy: "12", r: "9" }],
      ["path", { d: "M3 12h18M12 3a14.5 14.5 0 0 1 0 18M12 3a14.5 14.5 0 0 0 0 18" }],
    ], 16);
  }

  function makeTabIconNode(tabOrImgUrl) {
    const wrap = el("span", { class: "onde-row-icon" });
    const src = typeof tabOrImgUrl === "string"
      ? tabOrImgUrl
      : (tabOrImgUrl && tabOrImgUrl.getAttribute && tabOrImgUrl.getAttribute("image")) || "";
    if (src) {
      const img = el("img", { src, width: "16", height: "16", alt: "" });
      img.addEventListener("error", () => {
        img.remove();
        wrap.appendChild(makeGlobeSvg());
      });
      wrap.appendChild(img);
    } else {
      wrap.appendChild(makeGlobeSvg());
    }
    return wrap;
  }

  function pinOrUnpinActiveTab() {
    if (!win.gBrowser || !win.gBrowser.selectedTab) return;
    const tab = win.gBrowser.selectedTab;
    if (tab.pinned) win.gBrowser.unpinTab(tab);
    else win.gBrowser.pinTab(tab);
    renderPinnedSection();
  }

  function renderPinnedSection() {
    const sec = doc.getElementById("onde-pinned-section");
    if (!sec || !win.gBrowser) return;
    sec.textContent = "";

    const pinnedTabs = Array.from(win.gBrowser.tabs).filter(
      (t) =>
        t.pinned &&
        !t.closing &&
        (!t.dataset.ondeWorkspace || t.dataset.ondeWorkspace === activeWorkspaceId)
    );

    if (pinnedTabs.length === 0 && essentials.length === 0) {
      sec.setAttribute("data-empty", "true");
      return;
    }
    sec.removeAttribute("data-empty");

    for (const tab of pinnedTabs) {
      const row = el("button", {
        class: "onde-sidebar-row",
        "data-active": tab === win.gBrowser.selectedTab ? "true" : "false",
        title: `${tab.label || "Onglet épinglé"} (clic droit pour désépingler)`,
      });
      row.appendChild(makeTabIconNode(tab));
      row.appendChild(el("span", { class: "onde-row-label", textContent: tab.dataset.ondeCustomTitle || tab.label || "Onglet" }));
      row.addEventListener("click", () => { win.gBrowser.selectedTab = tab; });
      row.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        try { win.gBrowser.unpinTab(tab); } catch {}
        renderPinnedSection();
      });
      sec.appendChild(row);
    }

    essentials.forEach((item, idx) => {
      const activeSpec = win.gBrowser.selectedBrowser?.currentURI?.spec || "";
      const isSelected = !!(item.url && activeSpec && activeSpec.startsWith(item.url));
      const row = el("button", {
        class: "onde-sidebar-row",
        "data-active": isSelected ? "true" : "false",
        title: `${item.name} (clic droit pour retirer des épinglés)`,
      });
      let fav = "";
      try {
        const host = new URL(item.url).hostname;
        if (host) fav = `https://www.google.com/s2/favicons?sz=32&domain=${encodeURIComponent(host)}`;
      } catch {}
      row.appendChild(makeTabIconNode(fav));
      row.appendChild(el("span", { class: "onde-row-label", textContent: item.name || item.url }));
      row.addEventListener("click", () => {
        const existing = Array.from(win.gBrowser.tabs).find(
          (t) => t.linkedBrowser?.currentURI?.spec?.startsWith(item.url)
        );
        if (existing) win.gBrowser.selectedTab = existing;
        else {
          const nt = win.gBrowser.addTrustedTab(item.url);
          nt.dataset.ondeWorkspace = activeWorkspaceId;
          win.gBrowser.selectedTab = nt;
        }
      });
      row.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        essentials.splice(idx, 1);
        saveEssentials();
        renderPinnedSection();
      });
      sec.appendChild(row);
    });
  }

  // --- Dossiers d'onglets ---
  let pendingFolderTab = null;

  function setupFolderModal() {
    if (doc.getElementById("onde-folder-modal")) return;
    const modal = el("div", { id: "onde-folder-modal" });
    modal.appendChild(el("div", { textContent: "Nouveau dossier d'onglets", style: "font-weight:600;font-size:13px;" }));
    const input = el("input", { id: "onde-folder-input", type: "text", placeholder: "Nom du dossier…" });
    const actions = el("div", { style: "display:flex;justify-content:flex-end;gap:6px;" });
    const cancelBtn = el("button", { class: "onde-modal-btn", textContent: "Annuler" });
    const createBtn = el("button", { class: "onde-modal-btn onde-modal-btn-primary", textContent: "Créer" });

    const closeModal = () => {
      modal.removeAttribute("data-open");
      input.value = "";
      pendingFolderTab = null;
    };

    const submit = () => {
      const name = input.value.trim();
      if (!name) return;
      const folder = {
        id: "fld-" + Date.now(),
        name,
        workspaceId: activeWorkspaceId,
        collapsed: false,
      };
      folders.push(folder);
      saveFolders();
      const targetTab = pendingFolderTab || win.gBrowser?.selectedTab;
      if (targetTab && !targetTab.pinned) {
        targetTab.dataset.ondeFolderId = folder.id;
        targetTab.setAttribute("onde-folder-hidden", "true");
      }
      closeModal();
      renderFoldersSection();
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
    modal.appendChild(actions);
    root.appendChild(modal);
  }

  function openFolderModal(tabForFolder = null) {
    setupFolderModal();
    pendingFolderTab = tabForFolder;
    const modal = doc.getElementById("onde-folder-modal");
    const input = doc.getElementById("onde-folder-input");
    if (!modal || !input) return;
    modal.setAttribute("data-open", "true");
    input.value = "";
    input.focus();
  }

  function renderFoldersSection() {
    const sec = doc.getElementById("onde-folders-section");
    if (!sec || !win.gBrowser) return;
    sec.textContent = "";

    const wsFolders = folders.filter((f) => !f.workspaceId || f.workspaceId === activeWorkspaceId);
    const validIds = new Set(wsFolders.map((f) => f.id));

    for (const t of win.gBrowser.tabs) {
      if (t.dataset.ondeFolderId && validIds.has(t.dataset.ondeFolderId) && !t.pinned) {
        t.setAttribute("onde-folder-hidden", "true");
      } else if (!t.dataset.ondeFolderId) {
        t.removeAttribute("onde-folder-hidden");
      }
    }

    if (wsFolders.length === 0) {
      sec.setAttribute("data-empty", "true");
      return;
    }
    sec.removeAttribute("data-empty");

    for (const folder of wsFolders) {
      const group = el("div", { class: "onde-folder-group" });
      const header = el("div", {
        class: "onde-sidebar-row onde-folder-header",
        title: `${folder.name} (clic pour replier · clic droit pour supprimer le dossier)`,
      });

      const iconWrap = el("span", { class: "onde-row-icon" });
      iconWrap.appendChild(
        folder.collapsed
          ? svgIcon([["path", { d: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" }]], 16)
          : svgIcon([["path", { d: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v2H3z" }], ["path", { d: "M3 11h18l-1.5 8H4.5z" }]], 16)
      );
      header.appendChild(iconWrap);
      header.appendChild(el("span", { class: "onde-row-label", textContent: folder.name }));

      const addTabBtn = el("button", {
        class: "onde-folder-add-btn",
        title: "Ranger l'onglet actif dans ce dossier",
        textContent: "+",
      });
      addTabBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const cur = win.gBrowser?.selectedTab;
        if (cur && !cur.pinned) {
          cur.dataset.ondeFolderId = folder.id;
          cur.setAttribute("onde-folder-hidden", "true");
          folder.collapsed = false;
          saveFolders();
          renderFoldersSection();
        }
      });
      header.appendChild(addTabBtn);

      header.addEventListener("click", () => {
        folder.collapsed = !folder.collapsed;
        saveFolders();
        renderFoldersSection();
      });

      header.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        for (const t of win.gBrowser.tabs) {
          if (t.dataset.ondeFolderId === folder.id) {
            delete t.dataset.ondeFolderId;
            t.removeAttribute("onde-folder-hidden");
          }
        }
        folders = folders.filter((f) => f.id !== folder.id);
        saveFolders();
        renderFoldersSection();
      });

      group.appendChild(header);

      if (!folder.collapsed) {
        const childrenWrap = el("div", { class: "onde-folder-children" });
        const folderTabs = Array.from(win.gBrowser.tabs).filter(
          (t) => t.dataset.ondeFolderId === folder.id && !t.closing && t.getAttribute("onde-ws-hidden") !== "true"
        );
        for (const tab of folderTabs) {
          const itemRow = el("button", {
            class: "onde-sidebar-row onde-folder-tab",
            "data-active": tab === win.gBrowser.selectedTab ? "true" : "false",
            title: `${tab.label || "Onglet"} (clic droit pour sortir du dossier)`,
          });
          itemRow.appendChild(makeTabIconNode(tab));
          itemRow.appendChild(el("span", { class: "onde-row-label", textContent: tab.dataset.ondeCustomTitle || tab.label || "Onglet" }));
          const closeTabBtn = el("span", { class: "onde-row-close", textContent: "×", title: "Fermer l'onglet" });
          closeTabBtn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            try { win.gBrowser.removeTab(tab); } catch {}
          });
          itemRow.appendChild(closeTabBtn);

          itemRow.addEventListener("click", () => { win.gBrowser.selectedTab = tab; });
          itemRow.addEventListener("contextmenu", (ev) => {
            ev.preventDefault();
            delete tab.dataset.ondeFolderId;
            tab.removeAttribute("onde-folder-hidden");
            renderFoldersSection();
          });
          childrenWrap.appendChild(itemRow);
        }
        group.appendChild(childrenWrap);
      }

      sec.appendChild(group);
    }
  }

  // ========================================================================
  // 5. Historique intégré dans la barre latérale (même largeur 240 px)
  // ========================================================================
  let sidebarView = "tabs"; // "tabs" | "history"

  function queryRecentHistory(maxResults = 120) {
    const entries = [];
    try {
      const historySvc = Cc["@mozilla.org/browser/nav-history-service;1"].getService(Ci.nsINavHistoryService);
      const query = historySvc.getNewQuery();
      const options = historySvc.getNewQueryOptions();
      options.sortingMode = options.SORT_BY_DATE_DESCENDING;
      options.maxResults = maxResults;
      const result = historySvc.executeQuery(query, options);
      const container = result.root;
      container.containerOpen = true;
      for (let i = 0; i < container.childCount; i++) {
        const node = container.getChild(i);
        if (!node.uri || node.uri.startsWith("about:") || node.uri.startsWith("chrome:") || node.uri.startsWith("moz-extension:")) continue;
        let host = "autres";
        try { host = new URL(node.uri).hostname.replace(/^www\./, "") || "autres"; } catch {}
        entries.push({
          title: node.title || host,
          url: node.uri,
          host,
        });
      }
      container.containerOpen = false;
    } catch {}
    return entries;
  }

  function renderSidebarHistory(filterText = "") {
    const tree = doc.getElementById("onde-sh-tree");
    if (!tree) return;
    tree.textContent = "";

    const q = (filterText || "").trim().toLowerCase();
    const entries = queryRecentHistory(140).filter(
      (e) => !q || e.title.toLowerCase().includes(q) || e.host.toLowerCase().includes(q) || e.url.toLowerCase().includes(q)
    );

    if (entries.length === 0) {
      tree.appendChild(el("div", {
        class: "onde-sh-empty",
        textContent: "Aucun historique récent.",
      }));
      return;
    }

    const byHost = new Map();
    for (const item of entries) {
      if (!byHost.has(item.host)) byHost.set(item.host, []);
      byHost.get(item.host).push(item);
    }

    for (const [host, pages] of byHost.entries()) {
      const details = el("details", { class: "onde-sh-group", open: "open" });
      const summary = el("summary", { class: "onde-sidebar-row onde-sh-domain" });
      summary.appendChild(makeGlobeSvg());
      summary.appendChild(el("span", { class: "onde-row-label", textContent: host }));
      summary.appendChild(el("span", { class: "onde-sh-count", textContent: String(pages.length) }));
      details.appendChild(summary);

      const children = el("div", { class: "onde-sh-items" });
      for (const p of pages.slice(0, 15)) {
        const btn = el("button", {
          class: "onde-sidebar-row onde-sh-item",
          title: p.url,
        });
        btn.appendChild(el("span", { class: "onde-row-label", textContent: p.title }));
        btn.addEventListener("click", () => {
          if (!win.gBrowser) return;
          const t = win.gBrowser.addTrustedTab(p.url);
          t.dataset.ondeWorkspace = activeWorkspaceId;
          win.gBrowser.selectedTab = t;
        });
        children.appendChild(btn);
      }
      details.appendChild(children);
      tree.appendChild(details);
    }
  }

  function toggleSidebarHistory(forceState) {
    const shell = doc.getElementById("onde-sidebar-shell");
    const btn = doc.getElementById("onde-btn-history");
    if (!shell) return;

    const next = typeof forceState === "string"
      ? forceState
      : (sidebarView === "history" ? "tabs" : "history");
    sidebarView = next;
    shell.setAttribute("data-view", sidebarView);
    if (btn) btn.setAttribute("data-active", sidebarView === "history" ? "true" : "false");

    if (sidebarView === "history") {
      // Si la barre latérale était masquée en mode compact, l'afficher pour montrer l'historique
      if (compactMode) applyCompactMode(false);
      const filterInput = doc.getElementById("onde-sh-filter");
      renderSidebarHistory(filterInput ? filterInput.value : "");
      if (filterInput) filterInput.focus();
    }
  }

  // ========================================================================
  // 6. Navigation & Pages Onde
  // ========================================================================
  function openOndeNewTab() {
    if (!win.gBrowser) return null;
    const t = win.gBrowser.addTrustedTab(ONDE_NEWTAB_URL);
    t.dataset.ondeWorkspace = activeWorkspaceId;
    win.gBrowser.selectedTab = t;
    return t;
  }

  function goOndeHome() {
    if (!win.gBrowser || !win.gBrowser.selectedBrowser) return;
    try {
      win.gBrowser.selectedBrowser.loadURI(Services.io.newURI(ONDE_NEWTAB_URL), {
        triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
      });
    } catch {
      openOndeNewTab();
    }
  }

  function openOndeDownloads() {
    if (!win.gBrowser) return;
    const url = "about:downloads";
    const existing = Array.from(win.gBrowser.tabs).find(
      (t) => t.linkedBrowser?.currentURI?.spec?.startsWith(url)
    );
    if (existing) {
      win.gBrowser.selectedTab = existing;
    } else {
      const t = win.gBrowser.addTrustedTab(url);
      t.dataset.ondeWorkspace = activeWorkspaceId;
      win.gBrowser.selectedTab = t;
    }
  }

  function openOndeSettings() {
    if (!win.gBrowser) return;
    const existing = Array.from(win.gBrowser.tabs).find(
      (t) => t.linkedBrowser?.currentURI?.spec?.startsWith(ONDE_SETTINGS_URL)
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
        !t.dataset.ondeFolderId &&
        !t.closing
    );
    if (toClose.length === 0) return;
    openOndeNewTab();
    for (const t of toClose) {
      try { win.gBrowser.removeTab(t); } catch {}
    }
  }

  function syncNavButtons() {
    const backBtn = doc.getElementById("onde-btn-back");
    const fwdBtn = doc.getElementById("onde-btn-forward");
    if (backBtn && win.gBrowser) {
      if (win.gBrowser.canGoBack) backBtn.removeAttribute("disabled");
      else backBtn.setAttribute("disabled", "true");
    }
    if (fwdBtn && win.gBrowser) {
      if (win.gBrowser.canGoForward) fwdBtn.removeAttribute("disabled");
      else fwdBtn.setAttribute("disabled", "true");
    }
  }

  function syncMaximizeIcon() {
    const maxBtn = doc.getElementById("onde-win-max");
    if (!maxBtn) return;
    const isMax = win.windowState === win.STATE_MAXIMIZED;
    maxBtn.setAttribute("title", isMax ? "Niveau inférieur" : "Agrandir");
    maxBtn.textContent = "";
    if (isMax) {
      maxBtn.appendChild(svgIcon([
        ["rect", { x: "5", y: "8", width: "11", height: "11", rx: "1" }],
        ["path", { d: "M8 8V5h11v11h-3" }],
      ], 16));
    } else {
      maxBtn.appendChild(svgIcon([
        ["rect", { x: "5", y: "5", width: "14", height: "14", rx: "1.2" }],
      ], 16));
    }
  }

  function repositionUrlbar(pos) {
    const urlbarContainer = doc.getElementById("urlbar-container");
    const topSlot = doc.getElementById("onde-top-urlbar");
    if (!urlbarContainer || !topSlot) return;
    if (urlbarContainer.parentNode !== topSlot) {
      topSlot.appendChild(urlbarContainer);
    }
    root.setAttribute("onde-urlbar-pos", pos === "floating" ? "floating" : "top");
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
      { label: "Nouveau dossier d'onglets…", run: () => openFolderModal(win.gBrowser?.selectedTab) },
      { label: "Épingler / Désépingler l'onglet", run: pinOrUnpinActiveTab },
      { label: "Écran partagé côte à côte", hint: "Ctrl+Alt+S", run: () => toggleSplitScreen("horizontal") },
      { label: "Écran partagé haut / bas", run: () => toggleSplitScreen("vertical") },
      { sep: true },
      { label: "Graphe d'historique Obsidian", hint: "Ctrl+Shift+H", run: () => { if (win.OndeHistoryGraph) win.OndeHistoryGraph.open(); } },
      { label: "Personnaliser le style…", hint: "Ctrl+Alt+P", run: () => { if (win.OndeCustomizer) win.OndeCustomizer.open(); } },
      { label: "Paramètres d'Onde", run: openOndeSettings },
      { sep: true },
      { label: "Extensions (uBlock Origin…)", run: () => { if (win.gBrowser) win.gBrowser.selectedTab = win.gBrowser.addTrustedTab("about:addons"); } },
      { label: "Menu navigateur complet…", run: () => {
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
      const mBtn = doc.getElementById("onde-menu-btn");
      if (
        menu.getAttribute("data-open") === "true" &&
        !menu.contains(ev.target) &&
        (!mBtn || !mBtn.contains(ev.target))
      ) {
        menu.removeAttribute("data-open");
      }
    });

    root.appendChild(menu);
  }

  // ========================================================================
  // 7. Montage de la barre du haut (38 px) et de la barre latérale (240 px)
  // ========================================================================
  function mountTopBar() {
    const navBar = doc.getElementById("nav-bar");
    if (!navBar || doc.getElementById("onde-top-bar")) return;

    const bar = el("div", { id: "onde-top-bar" });

    function makeTopBtn(id, title, shapes, onClick) {
      const b = el("button", { id, class: "onde-top-btn", title });
      b.appendChild(svgIcon(shapes, 16));
      if (onClick) b.addEventListener("click", onClick);
      return b;
    }

    // 1. Accueil
    const btnHome = makeTopBtn("onde-btn-home", "Accueil", [
      ["path", { d: "M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1z" }],
    ], goOndeHome);

    // 2. Barre latérale
    const btnSidebar = makeTopBtn("onde-compact-btn", "Afficher / masquer la barre latérale (Ctrl+Alt+C)", [
      ["rect", { x: "3", y: "4", width: "18", height: "16", rx: "2.5" }],
      ["path", { d: "M9 4v16" }],
    ], () => applyCompactMode(!compactMode));

    // 3. Historique (dans la barre latérale, même largeur 240 px)
    const btnHistory = makeTopBtn("onde-btn-history", "Historique dans la barre latérale (Ctrl+H)", [
      ["path", { d: "M3 12a9 9 0 1 0 3-6.7L3 8" }],
      ["path", { d: "M3 3v5h5" }],
      ["path", { d: "M12 7v5l3 2" }],
    ], () => toggleSidebarHistory());
    btnHistory.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      if (win.OndeHistoryGraph) win.OndeHistoryGraph.open();
    });

    // 4. Téléchargements
    const btnDownloads = makeTopBtn("onde-btn-downloads", "Téléchargements", [
      ["path", { d: "M12 3v12m0 0l-4-4m4 4l4-4" }],
      ["path", { d: "M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" }],
    ], openOndeDownloads);

    // 5. Réglages
    const btnSettings = makeTopBtn("onde-btn-settings", "Réglages d'Onde (clic droit : style rapide)", [
      ["circle", { cx: "12", cy: "12", r: "3" }],
      ["path", { d: "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" }],
    ], openOndeSettings);
    btnSettings.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      if (win.OndeCustomizer) win.OndeCustomizer.open();
    });

    // 6. Nouvel onglet
    const btnNewTab = makeTopBtn("onde-btn-newtab", "Nouvel onglet (Ctrl+T)", [
      ["path", { d: "M12 5v14M5 12h14" }],
    ], openOndeNewTab);

    // 7. Retour
    const btnBack = makeTopBtn("onde-btn-back", "Page précédente", [
      ["path", { d: "M19 12H5m0 0l6-6m-6 6l6 6" }],
    ], () => { if (win.gBrowser && win.gBrowser.canGoBack) win.gBrowser.goBack(); });

    // 8. Avancer
    const btnForward = makeTopBtn("onde-btn-forward", "Page suivante", [
      ["path", { d: "M5 12h14m0 0l-6-6m6 6l-6 6" }],
    ], () => { if (win.gBrowser && win.gBrowser.canGoForward) win.gBrowser.goForward(); });

    // 9. Recharger
    const btnReload = makeTopBtn("onde-btn-reload", "Actualiser la page (Ctrl+R)", [
      ["path", { d: "M21 12a9 9 0 1 1-2.64-6.36L21 8" }],
      ["path", { d: "M21 3v5h-5" }],
    ], () => {
      if (win.BrowserCommands && win.BrowserCommands.reload) win.BrowserCommands.reload();
      else if (win.gBrowser) win.gBrowser.reload();
    });

    // 10. Adresse (tout l'espace restant)
    const urlSlot = el("div", { id: "onde-top-urlbar" });
    const urlbarContainer = doc.getElementById("urlbar-container");
    if (urlbarContainer) urlSlot.appendChild(urlbarContainer);

    // 11. Menu
    const btnMenu = makeTopBtn("onde-menu-btn", "Menu Onde", [
      ["path", { d: "M4 7h16M4 12h16M4 17h16" }],
    ], (ev) => {
      ev.stopPropagation();
      const qm = doc.getElementById("onde-quick-menu");
      if (!qm) return;
      if (qm.getAttribute("data-open") === "true") {
        qm.removeAttribute("data-open");
      } else {
        const r = btnMenu.getBoundingClientRect();
        qm.style.top = `${Math.round(r.bottom + 4)}px`;
        qm.style.right = `${Math.max(8, Math.round(win.innerWidth - r.right))}px`;
        qm.style.left = "auto";
        qm.setAttribute("data-open", "true");
      }
    });

    // 12. Boutons de fenêtre (Réduire —, Agrandir/Restaurer □, Fermer ×)
    const winControls = el("div", { id: "onde-win-controls" });
    const btnMin = makeTopBtn("onde-win-min", "Réduire", [
      ["path", { d: "M5 12h14" }],
    ], () => { try { win.minimize(); } catch {} });

    const btnMax = makeTopBtn("onde-win-max", "Agrandir", [
      ["rect", { x: "5", y: "5", width: "14", height: "14", rx: "1.2" }],
    ], () => {
      try {
        if (win.windowState === win.STATE_MAXIMIZED) win.restore();
        else win.maximize();
      } catch {}
    });

    const btnClose = makeTopBtn("onde-win-close", "Fermer", [
      ["path", { d: "M6 6l12 12M18 6L6 18" }],
    ], (ev) => {
      try {
        if (typeof win.BrowserTryToCloseWindow === "function") win.BrowserTryToCloseWindow(ev);
        else if (win.BrowserCommands && typeof win.BrowserCommands.tryToCloseWindow === "function") {
          win.BrowserCommands.tryToCloseWindow(ev);
        } else {
          win.close();
        }
      } catch {
        try { win.close(); } catch {}
      }
    });

    winControls.appendChild(btnMin);
    winControls.appendChild(btnMax);
    winControls.appendChild(btnClose);

    bar.appendChild(btnHome);
    bar.appendChild(btnSidebar);
    bar.appendChild(btnHistory);
    bar.appendChild(btnDownloads);
    bar.appendChild(btnSettings);
    bar.appendChild(btnNewTab);
    bar.appendChild(btnBack);
    bar.appendChild(btnForward);
    bar.appendChild(btnReload);
    bar.appendChild(urlSlot);
    bar.appendChild(btnMenu);
    bar.appendChild(winControls);

    navBar.insertBefore(bar, navBar.firstChild);
    syncMaximizeIcon();
    syncNavButtons();
  }

  function forceVerticalTabsExpanded() {
    try {
      if (win.SidebarController) {
        if (win.SidebarController.updateUIState) {
          win.SidebarController.updateUIState({ launcherExpanded: true, sidebarExpanded: false });
        }
        if (win.SidebarController.sidebarMain) {
          win.SidebarController.sidebarMain.expanded = true;
        }
      }
    } catch {}

    const sbEl = doc.getElementById("sidebar-main") || doc.querySelector("sidebar-main");
    if (sbEl) {
      sbEl.setAttribute("expanded", "");
      sbEl.setAttribute("customWidth", "");
      try { if ("expanded" in sbEl) sbEl.expanded = true; } catch {}

      if (sbEl.shadowRoot && !sbEl.shadowRoot.getElementById("onde-shadow-reset")) {
        const st = doc.createElementNS(HTML_NS, "style");
        st.id = "onde-shadow-reset";
        st.textContent = `
          :host { width: 100% !important; max-width: 100% !important; }
          .wrapper {
            width: 100% !important;
            max-width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
            -moz-window-dragging: no-drag !important;
          }
          .buttons-wrapper,
          #sidebar-tools-and-extensions-splitter,
          .actions-list,
          .tools-and-extensions,
          .bottom-actions,
          moz-button[view="viewCustomizeSidebar"],
          .customize-button {
            display: none !important;
          }
        `;
        sbEl.shadowRoot.appendChild(st);
      }
    }

    const tabsEl = doc.getElementById("tabbrowser-tabs");
    if (tabsEl) {
      tabsEl.setAttribute("orient", "vertical");
      tabsEl.setAttribute("expanded", "");
      if (!tabsEl.__ondeExpandedObs) {
        tabsEl.__ondeExpandedObs = new win.MutationObserver(() => {
          if (!tabsEl.hasAttribute("expanded")) tabsEl.setAttribute("expanded", "");
        });
        tabsEl.__ondeExpandedObs.observe(tabsEl, { attributes: true, attributeFilter: ["expanded"] });
      }
    }

    // Fermer #sidebar-box natif s'il était resté ouvert d'une session précédente
    const sidebarBox = doc.getElementById("sidebar-box");
    if (sidebarBox && !sidebarBox.hidden) {
      try { if (win.SidebarController?.hide) win.SidebarController.hide(); } catch {}
      sidebarBox.hidden = true;
    }
  }

  function mountZenSidebar() {
    const browserBox = doc.getElementById("browser");
    if (!browserBox) return;

    mountTopBar();

    let shell = doc.getElementById("onde-sidebar-shell");
    if (!shell) {
      shell = el("div", { id: "onde-sidebar-shell", "data-view": "tabs" });
      browserBox.insertBefore(shell, browserBox.firstChild);
    }

    // Vue A : Onglets (1. Épinglés -> 2. Dossiers -> 3. Séparateur « Effacer » -> 4. Onglets temporaires)
    let tabsView = doc.getElementById("onde-tabs-view");
    if (!tabsView) {
      tabsView = el("div", { id: "onde-tabs-view" });

      const pinnedSec = el("div", { id: "onde-pinned-section", "data-empty": "true" });
      const foldersSec = el("div", { id: "onde-folders-section", "data-empty": "true" });

      const divider = el("div", { id: "onde-clear-divider" });
      divider.appendChild(el("span", { class: "onde-divider-line" }));
      const clearBtn = el("button", {
        id: "onde-clear-btn",
        title: "Fermer les onglets temporaires de cet espace",
        textContent: "Effacer",
      });
      clearBtn.addEventListener("click", clearWorkspaceTabs);
      divider.appendChild(clearBtn);

      const tempWrap = el("div", { id: "onde-temp-tabs-wrap" });
      const nativeSidebar =
        doc.getElementById("sidebar-main") ||
        doc.querySelector("sidebar-main") ||
        doc.getElementById("vertical-tabs");
      if (nativeSidebar) tempWrap.appendChild(nativeSidebar);

      tabsView.appendChild(pinnedSec);
      tabsView.appendChild(foldersSec);
      tabsView.appendChild(divider);
      tabsView.appendChild(tempWrap);
      shell.appendChild(tabsView);
    }

    // Vue B : Historique dans la barre latérale (même largeur 240 px que les onglets)
    if (!doc.getElementById("onde-history-view")) {
      const histView = el("div", { id: "onde-history-view" });
      const histHeader = el("div", { class: "onde-sh-header" });
      histHeader.appendChild(el("span", { class: "onde-sh-title", textContent: "Historique" }));

      const hdrActions = el("div", { style: "display:inline-flex;align-items:center;gap:4px;" });
      const graphBtn = el("button", {
        class: "onde-sh-mini-btn",
        title: "Ouvrir le graphe Obsidian complet (Ctrl+Shift+H)",
        textContent: "Graphe",
      });
      graphBtn.addEventListener("click", () => {
        if (win.OndeHistoryGraph) win.OndeHistoryGraph.open();
      });
      const closeHistBtn = el("button", {
        class: "onde-sh-mini-btn",
        title: "Retour aux onglets",
        textContent: "✕",
      });
      closeHistBtn.addEventListener("click", () => toggleSidebarHistory("tabs"));
      hdrActions.appendChild(graphBtn);
      hdrActions.appendChild(closeHistBtn);
      histHeader.appendChild(hdrActions);

      const filterInput = el("input", {
        id: "onde-sh-filter",
        type: "text",
        placeholder: "Filtrer l'historique…",
      });
      filterInput.addEventListener("input", () => renderSidebarHistory(filterInput.value));

      const tree = el("div", { id: "onde-sh-tree" });
      histView.appendChild(histHeader);
      histView.appendChild(filterInput);
      histView.appendChild(tree);
      shell.appendChild(histView);
    }

    // En bas de la barre latérale : uniquement les espaces et le « + »
    if (!doc.getElementById("onde-sidebar-bottom")) {
      const bottom = el("div", { id: "onde-sidebar-bottom" });
      const dock = el("div", { id: "onde-ws-dock" });
      const addWsBtn = el("button", {
        id: "onde-ws-add-right",
        class: "onde-ws-add-btn",
        title: "Créer un espace de travail",
      });
      addWsBtn.appendChild(svgIcon([["path", { d: "M12 5v14M5 12h14" }]], 16));
      addWsBtn.addEventListener("click", openWorkspaceModal);

      bottom.appendChild(dock);
      bottom.appendChild(addWsBtn);
      shell.appendChild(bottom);
    }

    forceVerticalTabsExpanded();
    setupQuickMenu();
    setupWorkspaceModal();
    setupFolderModal();
    setupTabContextMenuHook();
    shortenUrlbarPlaceholder();
    renderPinnedSection();
    renderFoldersSection();
    renderWorkspaceDock();
  }

  function setupTabContextMenuHook() {
    const ctx = doc.getElementById("tabContextMenu");
    if (!ctx || ctx.__ondeFolderHooked) return;
    ctx.__ondeFolderHooked = true;

    const sep = doc.createXULElement ? doc.createXULElement("menuseparator") : el("hr");
    sep.id = "onde-tabctx-sep";
    const mkFolderItem = doc.createXULElement ? doc.createXULElement("menuitem") : el("div");
    mkFolderItem.id = "onde-tabctx-folder";
    mkFolderItem.setAttribute("label", "Nouveau dossier avec cet onglet…");
    mkFolderItem.addEventListener("command", () => {
      const targetTab = win.TabContextMenu?.contextTab || win.gBrowser?.selectedTab;
      openFolderModal(targetTab);
    });

    ctx.appendChild(sep);
    ctx.appendChild(mkFolderItem);
  }

  // ========================================================================
  // 8. Palette de commandes et onglets (Ctrl+K)
  // ========================================================================
  let paletteItems = [];
  let paletteIndex = 0;

  function buildPaletteItems(query) {
    const q = (query || "").trim().toLowerCase();
    const items = [];

    if (win.gBrowser) {
      for (const tab of win.gBrowser.tabs) {
        const title = tab.dataset.ondeCustomTitle || tab.label || "Onglet";
        const url = tab.linkedBrowser?.currentURI?.spec || "";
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
      { label: "Historique dans la barre latérale", badge: "Ctrl+H", run: () => toggleSidebarHistory() },
      { label: "Graphe d'historique Obsidian", badge: "Ctrl+Shift+H", run: () => { if (win.OndeHistoryGraph) win.OndeHistoryGraph.open(); } },
      { label: "Nouveau dossier d'onglets…", badge: "Dossier", run: () => openFolderModal(win.gBrowser?.selectedTab) },
      { label: "Personnaliser Onde", badge: "Ctrl+Alt+P", run: () => { if (win.OndeCustomizer) win.OndeCustomizer.open(); } },
      { label: compactMode ? "Afficher la barre latérale" : "Masquer la barre latérale (mode compact)", badge: "Ctrl+Alt+C", run: () => applyCompactMode(!compactMode) },
      { label: splitTabs ? "Quitter l'écran partagé" : "Écran partagé côte à côte", badge: "Ctrl+Alt+S", run: () => toggleSplitScreen("horizontal") },
      { label: "Nouvel onglet", badge: "Ctrl+T", run: openOndeNewTab },
      { label: "Paramètres d'Onde", badge: "Réglages", run: openOndeSettings },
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
      placeholder: "Rechercher un onglet, l'historique ou une commande…",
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
  // 9. Événements onglets, renommage double-clic, MRU et raccourcis clavier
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
      renderPinnedSection();
      renderFoldersSection();
    };

    input.addEventListener("blur", () => finish(true));
    input.addEventListener("keydown", (ev) => {
      ev.stopPropagation();
      if (ev.key === "Enter") { ev.preventDefault(); finish(true); }
      else if (ev.key === "Escape") { ev.preventDefault(); finish(false); }
    });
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
    win.addEventListener("sizemodechange", syncMaximizeIcon);

    if (win.gBrowser && win.gBrowser.tabContainer) {
      if (win.gBrowser.selectedTab) {
        recordTabFocus(win.gBrowser.selectedTab);
        redirectAboutNewTab(win.gBrowser.selectedTab);
      }

      if (win.gBrowser.addTabsProgressListener) {
        win.gBrowser.addTabsProgressListener({
          onLocationChange() {
            syncNavButtons();
          },
        });
      }

      win.gBrowser.tabContainer.addEventListener("TabOpen", (ev) => {
        const tab = ev.target;
        if (tab && !tab.dataset.ondeWorkspace) tab.dataset.ondeWorkspace = activeWorkspaceId;
        win.setTimeout(() => {
          redirectAboutNewTab(tab);
          syncNavButtons();
        }, 40);
      });

      win.gBrowser.tabContainer.addEventListener("TabSelect", () => {
        const sel = win.gBrowser.selectedTab;
        recordTabFocus(sel);
        syncNavButtons();
        renderPinnedSection();
        renderFoldersSection();
        if (splitTabs) {
          if (!splitTabs.includes(sel)) clearSplitScreen();
          else updateSplitFocusHighlight();
        }
      });

      win.gBrowser.tabContainer.addEventListener("TabPinned", () => {
        renderPinnedSection();
        renderFoldersSection();
      });

      win.gBrowser.tabContainer.addEventListener("TabUnpinned", () => {
        renderPinnedSection();
        renderFoldersSection();
      });

      win.gBrowser.tabContainer.addEventListener("TabClose", (ev) => {
        const closed = ev.target;
        const idx = tabMruStack.indexOf(closed);
        if (idx !== -1) tabMruStack.splice(idx, 1);

        if (splitTabs && splitTabs.includes(closed)) clearSplitScreen();
        win.setTimeout(() => {
          renderPinnedSection();
          renderFoldersSection();
        }, 20);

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

      win.gBrowser.tabContainer.addEventListener("TabAttrModified", (ev) => {
        const tab = ev.target;
        if (tab && tab.dataset.ondeCustomTitle && tab.getAttribute("label") !== tab.dataset.ondeCustomTitle) {
          tab.setAttribute("label", tab.dataset.ondeCustomTitle);
        }
        if (tab && (tab.pinned || tab.dataset.ondeFolderId)) {
          renderPinnedSection();
          renderFoldersSection();
        }
      });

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
      // Alt+1 à Alt+9 : changer d'espace de travail
      if (ev.altKey && !ev.ctrlKey && !ev.shiftKey && ev.key >= "1" && ev.key <= "9") {
        const idx = parseInt(ev.key, 10) - 1;
        if (workspaces[idx]) {
          ev.preventDefault();
          switchWorkspace(workspaces[idx].id);
          return;
        }
      }
      // Ctrl+H : historique intégré dans la barre latérale (240 px, sans ouvrir le panneau natif 338 px)
      if (ev.ctrlKey && !ev.altKey && !ev.shiftKey && ev.key.toLowerCase() === "h") {
        ev.preventDefault();
        ev.stopPropagation();
        toggleSidebarHistory();
        return;
      }
      // Ctrl+K : palette de commandes
      if (ev.ctrlKey && !ev.altKey && !ev.shiftKey && ev.key.toLowerCase() === "k") {
        ev.preventDefault();
        ev.stopPropagation();
        const bd = doc.getElementById("onde-palette-backdrop");
        if (bd && bd.getAttribute("data-open") === "true") closePalette();
        else openPalette();
        return;
      }
      // Ctrl+Shift+H : graphe d'historique Obsidian plein écran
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
    syncThemeButton: () => {},
    setCompactMode: applyCompactMode,
    openSettings: openOndeSettings,
    toggleSidebarHistory,
  };

  try {
    mountZenSidebar();
    setupCompactHoverTrigger();
    setupPalette();
    applyCompactMode(compactMode);
    applyWorkspaceFilter(false);
    if (win.OndeCustomizer) win.OndeCustomizer.applyConfig();
    bindEvents();

    const hasSidebar = !!(
      doc.getElementById("onde-sidebar-shell") &&
      doc.getElementById("onde-top-bar") &&
      doc.getElementById("onde-win-close") &&
      doc.getElementById("onde-history-view") &&
      doc.getElementById("onde-clear-btn")
    );
    const hasUrlbar = !!doc.querySelector("#onde-top-urlbar #urlbar-container");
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
