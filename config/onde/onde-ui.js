// Onde Browser v0.9.0 — Contrôleur principal « Brume & Marée »
// 1. Palette flottante Ctrl+T & Ctrl+L (~750 px, 5 suggestions avec vrais favicons couleur)
// 2. Menu du site à droite de la barre d'adresse (partager, capture, favori, extensions, sécurité, autorisations, zoom, cookies)
// 3. Barre latérale 240 px (épinglés, dossiers & sous-dossiers, séparateur Effacer, onglets + "+ Nouvel onglet" juste dessous, bas = Bibliothèque + Espaces + "+")
// 4. Bibliothèque Ctrl+H (chrome://onde/content/library.html)
// 5. Espaces OKLCH dérivés sur tout le navigateur (API complète multi-colonnes + glisser-déposer)
// 6. Jeu d'icônes SVG Onde 16 px / trait 1,5 px partout
// 10. Barre d'outils personnalisable par glisser-déposer (réserve, débordement, restaurer par défaut)

(function initOndeUI(win) {
  if (!win || win.__ondeInitialized) return;
  win.__ondeInitialized = true;

  const doc = win.document;
  const root = doc.documentElement;
  if (!root || root.getAttribute("windowtype") !== "navigator:browser") return;

  const Services = win.Services || globalThis.Services;
  const HTML_NS = "http://www.w3.org/1999/xhtml";

  const ONDE_NEWTAB_URL = "chrome://onde/content/newtab.html";
  const ONDE_SETTINGS_URL = "chrome://onde/content/settings.html";
  const ONDE_LIBRARY_URL = "chrome://onde/content/library.html";
  const ONDE_WELCOME_URL = "chrome://onde/content/welcome.html";

  const DEFAULT_WORKSPACES = [
    { id: "principal", name: "Céladon", icon: "onde", emoji: "", color: "#0d9488" },
  ];

  const WORKSPACE_SWATCHES = [
    "#0d9488", "#0284c7", "#4f46e5", "#059669",
    "#d97706", "#e11d48", "#64748b", "#0f766e",
  ];

  const WORKSPACE_ICONS = ["onde", "compass", "droplet", "sun", "moon", "folder"];

  const DEFAULT_TOOLBAR_LAYOUT = {
    left: ["home", "sidebar", "library", "back", "forward", "reload"],
    right: ["newtab", "downloads", "spaces", "settings"],
    overflow: [],
  };

  const ALL_TOOLBAR_ITEMS = [
    { id: "home", label: "Accueil", icon: "home" },
    { id: "sidebar", label: "Barre latérale", icon: "sidebar" },
    { id: "library", label: "Bibliothèque", icon: "library" },
    { id: "back", label: "Retour", icon: "back" },
    { id: "forward", label: "Avancer", icon: "forward" },
    { id: "reload", label: "Recharger", icon: "reload" },
    { id: "newtab", label: "Nouvel onglet", icon: "plus" },
    { id: "downloads", label: "Téléchargements", icon: "downloads" },
    { id: "spaces", label: "Espaces", icon: "spaces" },
    { id: "splitH", label: "Écran partagé", icon: "splitH" },
    { id: "screenshot", label: "Capture", icon: "screenshot" },
    { id: "extensions", label: "Extensions", icon: "extension" },
    { id: "settings", label: "Paramètres", icon: "settings" },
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

  function icon(name, size = 16) {
    if (win.OndeIcons) return win.OndeIcons.svgForDoc(doc, name, size);
    return el("span", { textContent: "•" });
  }

  function favNode(url, explicitImg = "") {
    if (win.OndeIcons) return win.OndeIcons.faviconForDoc(doc, url, explicitImg);
    return icon("globe", 16);
  }

  // ========================================================================
  // 1. Mode Compact (barre latérale masquée, revient au survol du bord)
  // ========================================================================
  let compactMode = getBoolPref("onde.compactMode", false);
  let peekTimer = null;

  function applyCompactMode(enabled) {
    compactMode = !!enabled;
    root.setAttribute("onde-compact", compactMode ? "true" : "false");
    setBoolPref("onde.compactMode", compactMode);
    const btn = doc.getElementById("onde-tbtn-sidebar");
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
      return !(sb && sb.matches(":hover")) &&
             !(wsModal && wsModal.getAttribute("data-open") === "true") &&
             !(folderModal && folderModal.getAttribute("data-open") === "true");
    };

    const scheduleHidePeek = (delay = 180) => {
      if (!compactMode) return;
      if (peekTimer) win.clearTimeout(peekTimer);
      peekTimer = win.setTimeout(() => {
        if (canClosePeek()) root.removeAttribute("onde-sidebar-peek");
      }, delay);
    };

    trigger.addEventListener("mouseenter", showPeek);

    win.addEventListener("mousemove", (ev) => {
      if (!compactMode) return;
      if (ev.clientY < 44 && root.getAttribute("onde-sidebar-peek") !== "true") return;
      const isRight = root.getAttribute("onde-sidebar-pos") === "right";
      const dist = isRight ? (win.innerWidth - ev.clientX) : ev.clientX;
      if (dist <= 12) showPeek();
      else if (root.getAttribute("onde-sidebar-peek") === "true") {
        const sbWidth = (doc.getElementById("onde-sidebar-shell")?.offsetWidth || 240) + 24;
        if (dist > sbWidth && canClosePeek()) scheduleHidePeek(160);
      }
    }, { passive: true });

    const sb = doc.getElementById("onde-sidebar-shell");
    if (sb) {
      sb.addEventListener("mouseenter", showPeek);
      sb.addEventListener("mouseleave", () => scheduleHidePeek(180));
    }
  }

  // ========================================================================
  // 2. Écran partagé façon Bureau : Presets (2, 3, 4 onglets) & Redimensionnement libre
  // ========================================================================
  const SPLIT_PRESETS = [
    { id: "2-cols",      count: 2, label: "2 côte à côte",        hint: "50 | 50",       cols: [50, 50],         rows: [100] },
    { id: "2-rows",      count: 2, label: "2 haut / bas",         hint: "50 / 50",       cols: [100],            rows: [50, 50] },
    { id: "2-focus",     count: 2, label: "Principal + latéral",  hint: "68 | 32",       cols: [68, 32],         rows: [100] },
    { id: "3-cols",      count: 3, label: "3 colonnes",           hint: "33 | 34 | 33",  cols: [33.3, 33.4, 33.3], rows: [100] },
    { id: "3-main-left", count: 3, label: "1 grand + 2 à droite", hint: "Bureau 1+2",    cols: [56, 44],         rows: [50, 50] },
    { id: "4-grid",      count: 4, label: "Grille de 4",          hint: "2 × 2",         cols: [50, 50],         rows: [50, 50] },
  ];

  let splitTabs = null;
  let splitPresetId = "2-cols";
  let splitSizes = { x1: 50, x2: 66.7, y1: 50 };

  function getTabPanel(tab) {
    if (!tab) return null;
    const id = tab.getAttribute("linkedpanel");
    return id ? doc.getElementById(id) : null;
  }

  function applySplitCssSizes() {
    const pc = doc.getElementById("tabbrowser-tabpanels");
    if (!pc || !splitTabs) return;
    const x1 = Math.max(15, Math.min(85, splitSizes.x1));
    const x2 = Math.max(x1 + 12, Math.min(88, splitSizes.x2));
    const y1 = Math.max(15, Math.min(85, splitSizes.y1));

    pc.style.setProperty("--split-x1", `${x1}%`);
    pc.style.setProperty("--split-x2", `${x2}%`);
    pc.style.setProperty("--split-y1", `${y1}%`);

    if (splitPresetId === "3-cols") {
      pc.style.setProperty("--split-c1", `${x1}fr`);
      pc.style.setProperty("--split-c2", `${Math.max(10, x2 - x1)}fr`);
      pc.style.setProperty("--split-c3", `${Math.max(10, 100 - x2)}fr`);
      pc.style.setProperty("--split-r1", "100fr");
      pc.style.setProperty("--split-r2", "0fr");
    } else if (splitPresetId === "2-rows") {
      pc.style.setProperty("--split-c1", "100fr");
      pc.style.setProperty("--split-c2", "0fr");
      pc.style.setProperty("--split-r1", `${y1}fr`);
      pc.style.setProperty("--split-r2", `${100 - y1}fr`);
    } else {
      pc.style.setProperty("--split-c1", `${x1}fr`);
      pc.style.setProperty("--split-c2", `${100 - x1}fr`);
      pc.style.setProperty("--split-r1", `${y1}fr`);
      pc.style.setProperty("--split-r2", `${100 - y1}fr`);
    }
  }

  function resetSplitSizesForPreset(presetId) {
    if (presetId === "2-focus") splitSizes = { x1: 68, x2: 84, y1: 50 };
    else if (presetId === "3-cols") splitSizes = { x1: 33.3, x2: 66.7, y1: 50 };
    else if (presetId === "3-main-left") splitSizes = { x1: 56, x2: 78, y1: 50 };
    else splitSizes = { x1: 50, x2: 66.7, y1: 50 };
    applySplitCssSizes();
  }

  function ensureSplitOverlay() {
    const pc = doc.getElementById("tabbrowser-tabpanels");
    if (!pc) return null;
    let ov = doc.getElementById("onde-split-overlay");
    if (ov) return ov;

    ov = el("div", { id: "onde-split-overlay" });

    const makeResizer = (id, cls, mode) => {
      const h = el("div", {
        id,
        class: `onde-split-resizer ${cls}`,
        title: "Glisser pour redimensionner · Double-clic pour réinitialiser",
      });
      h.addEventListener("dblclick", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        resetSplitSizesForPreset(splitPresetId);
      });
      h.addEventListener("pointerdown", (ev) => {
        if (ev.button !== 0 || !pc) return;
        ev.preventDefault();
        ev.stopPropagation();
        try { h.setPointerCapture(ev.pointerId); } catch {}
        pc.setAttribute("onde-split-dragging", "true");

        const onMove = (mev) => {
          const rect = pc.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          const px = ((mev.clientX - rect.left) / rect.width) * 100;
          const py = ((mev.clientY - rect.top) / rect.height) * 100;
          if (mode === "v1" || mode === "xy") {
            if (splitPresetId === "3-cols") {
              splitSizes.x1 = Math.max(14, Math.min(splitSizes.x2 - 14, px));
            } else {
              splitSizes.x1 = Math.max(15, Math.min(85, px));
            }
          }
          if (mode === "v2") {
            splitSizes.x2 = Math.max(splitSizes.x1 + 14, Math.min(86, px));
          }
          if (mode === "h1" || mode === "xy") {
            splitSizes.y1 = Math.max(15, Math.min(85, py));
          }
          applySplitCssSizes();
        };

        const onUp = (uev) => {
          try { h.releasePointerCapture(uev.pointerId); } catch {}
          pc.removeAttribute("onde-split-dragging");
          h.removeEventListener("pointermove", onMove);
          h.removeEventListener("pointerup", onUp);
          h.removeEventListener("pointercancel", onUp);
        };

        h.addEventListener("pointermove", onMove);
        h.addEventListener("pointerup", onUp);
        h.addEventListener("pointercancel", onUp);
      });
      return h;
    };

    ov.appendChild(makeResizer("onde-split-rv1", "onde-resizer-v1", "v1"));
    ov.appendChild(makeResizer("onde-split-rv2", "onde-resizer-v2", "v2"));
    ov.appendChild(makeResizer("onde-split-rh1", "onde-resizer-h1", "h1"));
    ov.appendChild(makeResizer("onde-split-rxy", "onde-resizer-xy", "xy"));

    // Barre flottante compacte de contrôle de l'écran partagé (choix d'onglet par zone, preset, quitter)
    const hud = el("div", { id: "onde-split-hud" });
    ov.appendChild(hud);
    pc.appendChild(ov);
    return ov;
  }

  function renderSplitHud() {
    const hud = doc.getElementById("onde-split-hud");
    if (!hud) return;
    hud.textContent = "";
    if (!splitTabs || !splitTabs.length) return;

    const presetBtn = el("button", {
      class: "onde-split-hud-btn",
      title: "Changer la disposition de l'écran partagé",
    });
    presetBtn.appendChild(icon("splitGrid", 14));
    const presetMeta = SPLIT_PRESETS.find((p) => p.id === splitPresetId) || SPLIT_PRESETS[0];
    presetBtn.appendChild(el("span", { textContent: presetMeta.label }));
    presetBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      openSplitPresetPopover(presetBtn);
    });
    hud.appendChild(presetBtn);

    splitTabs.forEach((t, slotIdx) => {
      const slotBtn = el("button", {
        class: "onde-split-slot-pill",
        "data-active": t === win.gBrowser?.selectedTab ? "true" : "false",
        title: `Zone ${slotIdx + 1} : cliquer pour cibler · clic droit pour remplacer l'onglet`,
      });
      slotBtn.appendChild(el("span", { class: "onde-split-slot-num", textContent: String(slotIdx + 1) }));
      const lbl = (t?.dataset?.ondeCustomTitle || t?.label || "Onglet").slice(0, 18);
      slotBtn.appendChild(el("span", { class: "onde-split-slot-lbl", textContent: lbl }));
      slotBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (t && win.gBrowser) {
          win.gBrowser.selectedTab = t;
          syncSplitActiveBorder();
          renderSplitHud();
        }
      });
      slotBtn.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        cycleTabInSplitSlot(slotIdx);
      });
      hud.appendChild(slotBtn);
    });

    const resetBtn = el("button", {
      class: "onde-split-hud-icon",
      title: "Réinitialiser les tailles",
    });
    resetBtn.appendChild(icon("reload", 13));
    resetBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      resetSplitSizesForPreset(splitPresetId);
    });
    hud.appendChild(resetBtn);

    const exitBtn = el("button", {
      class: "onde-split-hud-icon",
      title: "Quitter l'écran partagé",
    });
    exitBtn.appendChild(icon("close", 13));
    exitBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      clearSplitScreen();
    });
    hud.appendChild(exitBtn);
  }

  function syncSplitActiveBorder() {
    if (!splitTabs) return;
    const sel = win.gBrowser?.selectedTab;
    for (const t of splitTabs) {
      const panel = getTabPanel(t);
      if (panel) {
        panel.setAttribute("onde-split-active", t === sel ? "true" : "false");
      }
    }
  }

  function cycleTabInSplitSlot(slotIdx) {
    if (!splitTabs || !win.gBrowser) return;
    const candidates = Array.from(win.gBrowser.tabs).filter(
      (t) => !t.closing && t.getAttribute("onde-ws-hidden") !== "true" && !splitTabs.includes(t)
    );
    let nextTab = candidates[0];
    if (!nextTab) {
      nextTab = win.gBrowser.addTrustedTab(ONDE_NEWTAB_URL, { inBackground: true });
      nextTab.dataset.ondeWorkspace = activeWorkspaceId;
    }
    const oldTab = splitTabs[slotIdx];
    const oldPanel = getTabPanel(oldTab);
    if (oldPanel) {
      oldPanel.removeAttribute("onde-split-pane");
      oldPanel.removeAttribute("onde-split-slot");
      oldPanel.removeAttribute("onde-split-active");
    }
    if (oldTab) oldTab.removeAttribute("onde-split-tab");

    splitTabs[slotIdx] = nextTab;
    nextTab.setAttribute("onde-split-tab", "true");
    const newPanel = getTabPanel(nextTab);
    if (newPanel) {
      newPanel.setAttribute("onde-split-pane", String(slotIdx));
      newPanel.setAttribute("onde-split-slot", String(slotIdx));
    }
    win.gBrowser.selectedTab = nextTab;
    syncSplitActiveBorder();
    renderSplitHud();
    renderAllTabLists();
  }

  function clearSplitScreen() {
    const pc = doc.getElementById("tabbrowser-tabpanels");
    if (pc) {
      pc.removeAttribute("onde-split");
      pc.removeAttribute("onde-split-preset");
      pc.removeAttribute("onde-split-dir");
      pc.removeAttribute("onde-split-dragging");
    }
    if (splitTabs) {
      for (const t of splitTabs) {
        if (t) t.removeAttribute("onde-split-tab");
        const panel = getTabPanel(t);
        if (panel) {
          panel.removeAttribute("onde-split-pane");
          panel.removeAttribute("onde-split-slot");
          panel.removeAttribute("onde-split-active");
        }
      }
    }
    splitTabs = null;
    const btn = doc.getElementById("onde-tbtn-splitH");
    if (btn) btn.removeAttribute("data-active");
    const pop = doc.getElementById("onde-split-popover");
    if (pop) pop.removeAttribute("data-open");
    renderSplitHud();
    renderAllTabLists();
  }

  function applySplitPreset(presetId = "2-cols", extraTab = null) {
    if (!win.gBrowser) return;
    const preset = SPLIT_PRESETS.find((p) => p.id === presetId) || SPLIT_PRESETS[0];
    const pc = doc.getElementById("tabbrowser-tabpanels");
    if (!pc) return;

    // Nettoyer d'abord les attributs précédents tout en conservant les onglets déjà choisis
    const prevTabs = splitTabs ? splitTabs.filter((t) => t && !t.closing && t.parentNode) : [];
    if (splitTabs) {
      for (const t of splitTabs) {
        if (t) t.removeAttribute("onde-split-tab");
        const p = getTabPanel(t);
        if (p) {
          p.removeAttribute("onde-split-pane");
          p.removeAttribute("onde-split-slot");
          p.removeAttribute("onde-split-active");
        }
      }
    }

    const visibleTabs = Array.from(win.gBrowser.tabs).filter(
      (t) => t.getAttribute("onde-ws-hidden") !== "true" && !t.closing
    );
    const chosen = [];
    const pushUnique = (t) => {
      if (t && !t.closing && !chosen.includes(t) && chosen.length < preset.count) chosen.push(t);
    };

    pushUnique(win.gBrowser.selectedTab);
    if (extraTab) pushUnique(extraTab);
    for (const t of prevTabs) pushUnique(t);
    for (const t of visibleTabs) pushUnique(t);

    while (chosen.length < preset.count) {
      const nt = win.gBrowser.addTrustedTab(ONDE_NEWTAB_URL, { inBackground: true });
      nt.dataset.ondeWorkspace = activeWorkspaceId;
      chosen.push(nt);
    }

    splitTabs = chosen.slice(0, preset.count);
    splitPresetId = preset.id;

    pc.setAttribute("onde-split", "true");
    pc.setAttribute("onde-split-preset", preset.id);
    ensureSplitOverlay();
    resetSplitSizesForPreset(preset.id);

    splitTabs.forEach((t, idx) => {
      t.setAttribute("onde-split-tab", "true");
      const panel = getTabPanel(t);
      if (panel) {
        panel.setAttribute("onde-split-pane", String(idx));
        panel.setAttribute("onde-split-slot", String(idx));
        panel.addEventListener(
          "mousedown",
          () => {
            if (splitTabs && splitTabs.includes(t) && win.gBrowser.selectedTab !== t) {
              win.gBrowser.selectedTab = t;
              syncSplitActiveBorder();
              renderSplitHud();
            }
          },
          { passive: true }
        );
      }
    });

    syncSplitActiveBorder();
    renderSplitHud();
    const btn = doc.getElementById("onde-tbtn-splitH");
    if (btn) btn.setAttribute("data-active", "true");
    renderAllTabLists();
  }

  function toggleSplitScreen(directionOrPreset = "") {
    if (!win.gBrowser) return;
    let targetPreset = directionOrPreset;
    if (!targetPreset || targetPreset === "horizontal") {
      const cfg = win.OndeCustomizer ? win.OndeCustomizer.getConfig() : {};
      targetPreset = cfg.defaultSplitPreset || "2-cols";
    } else if (targetPreset === "vertical") {
      targetPreset = "2-rows";
    }
    if (splitTabs && splitPresetId === targetPreset) {
      clearSplitScreen();
      return;
    }
    applySplitPreset(targetPreset);
  }

  function buildSplitWireframeSvg(presetId) {
    const svg = doc.createElementNS(SVG_NS, "svg");
    svg.setAttribute("width", "36");
    svg.setAttribute("height", "24");
    svg.setAttribute("viewBox", "0 0 36 24");
    svg.setAttribute("class", "onde-split-wire");
    const rects = {
      "2-cols":      [[1, 1, 16, 22], [19, 1, 16, 22]],
      "2-rows":      [[1, 1, 34, 10], [1, 13, 34, 10]],
      "2-focus":     [[1, 1, 22, 22], [25, 1, 10, 22]],
      "3-cols":      [[1, 1, 10, 22], [13, 1, 10, 22], [25, 1, 10, 22]],
      "3-main-left": [[1, 1, 19, 22], [22, 1, 13, 10], [22, 13, 13, 10]],
      "4-grid":      [[1, 1, 16, 10], [19, 1, 16, 10], [1, 13, 16, 10], [19, 13, 16, 10]],
    }[presetId] || [[1, 1, 16, 22], [19, 1, 16, 22]];

    for (const [x, y, w, h] of rects) {
      const r = doc.createElementNS(SVG_NS, "rect");
      r.setAttribute("x", String(x));
      r.setAttribute("y", String(y));
      r.setAttribute("width", String(w));
      r.setAttribute("height", String(h));
      r.setAttribute("rx", "2.5");
      svg.appendChild(r);
    }
    return svg;
  }

  function openSplitPresetPopover(anchorEl = null) {
    let pop = doc.getElementById("onde-split-popover");
    if (!pop) {
      pop = el("div", { id: "onde-split-popover" });
      doc.addEventListener("mousedown", (ev) => {
        const sBtn = doc.getElementById("onde-tbtn-splitH");
        if (
          pop.getAttribute("data-open") === "true" &&
          !pop.contains(ev.target) &&
          (!sBtn || !sBtn.contains(ev.target))
        ) {
          pop.removeAttribute("data-open");
        }
      });
      root.appendChild(pop);
    }

    if (pop.getAttribute("data-open") === "true") {
      pop.removeAttribute("data-open");
      return;
    }

    pop.textContent = "";
    const head = el("div", { class: "onde-split-pop-head" });
    head.appendChild(el("span", { class: "onde-split-pop-title", textContent: "Écran partagé — Dispositions" }));
    head.appendChild(el("span", { class: "onde-split-pop-sub", textContent: "Glissez les bordures pour ajuster la taille" }));
    pop.appendChild(head);

    const grid = el("div", { class: "onde-split-pop-grid" });
    for (const p of SPLIT_PRESETS) {
      const card = el("button", {
        class: "onde-split-preset-card",
        "data-active": splitTabs && splitPresetId === p.id ? "true" : "false",
      });
      card.appendChild(buildSplitWireframeSvg(p.id));
      card.appendChild(el("span", { class: "onde-split-preset-lbl", textContent: p.label }));
      card.appendChild(el("span", { class: "onde-split-preset-hint", textContent: p.hint }));
      card.addEventListener("click", () => {
        pop.removeAttribute("data-open");
        applySplitPreset(p.id);
      });
      grid.appendChild(card);
    }
    pop.appendChild(grid);

    if (splitTabs) {
      const actionsRow = el("div", { class: "onde-split-pop-foot" });
      const resetB = el("button", { class: "onde-chip-btn", textContent: "Réinitialiser tailles" });
      resetB.addEventListener("click", () => {
        resetSplitSizesForPreset(splitPresetId);
        pop.removeAttribute("data-open");
      });
      const closeB = el("button", { class: "onde-chip-btn", textContent: "Quitter l'écran partagé" });
      closeB.addEventListener("click", () => {
        clearSplitScreen();
        pop.removeAttribute("data-open");
      });
      actionsRow.appendChild(resetB);
      actionsRow.appendChild(closeB);
      pop.appendChild(actionsRow);
    }

    const anchor = anchorEl || doc.getElementById("onde-tbtn-splitH");
    if (anchor) {
      const r = anchor.getBoundingClientRect();
      pop.style.top = `${Math.max(44, Math.min(win.innerHeight - 310, r.bottom + 8))}px`;
      pop.style.left = `${Math.max(12, Math.min(win.innerWidth - 324, r.left - 110))}px`;
    } else {
      pop.style.top = "50px";
      pop.style.left = `${Math.max(16, Math.round(win.innerWidth / 2 - 156))}px`;
    }
    pop.setAttribute("data-open", "true");
  }

  // ========================================================================
  // 3. Espaces de travail & Dérivation OKLCH sur tout le navigateur (Point 5)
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

  function reapplyWorkspaceHue() {
    const ws = getActiveWorkspace();
    const cfg = win.OndeCustomizer ? win.OndeCustomizer.getConfig() : {};
    const targetHex = cfg.accentOverride || ws.color || "#0d9488";
    if (win.OndeIcons) {
      const { h, cScale } = win.OndeIcons.hexToOklchHue(targetHex);
      root.style.setProperty("--space-h", String(h));
      root.style.setProperty("--space-c", String(cScale));
    }
  }

  function applyWorkspaceFilter(ensureTab = true) {
    if (!win.gBrowser) return;
    reapplyWorkspaceHue();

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
    renderTempTabsSection();
    renderWorkspaceDock();
  }

  function switchWorkspace(wsId) {
    if (!workspaces.some((w) => w.id === wsId)) return;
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
    reapplyWorkspaceHue();
    renderWorkspaceDock();
  }

  function updateWorkspaceById(wsId, patch) {
    const ws = workspaces.find((w) => w.id === wsId);
    if (!ws) return;
    Object.assign(ws, patch);
    saveWorkspaces(workspaces);
    reapplyWorkspaceHue();
    renderWorkspaceDock();
  }

  function createWorkspace({ name, color = "#0d9488", iconName = "onde", emoji = "" }) {
    const id = "ws-" + Date.now();
    const ws = { id, name: name || `Espace ${workspaces.length + 1}`, icon: iconName, emoji, color };
    workspaces.push(ws);
    saveWorkspaces(workspaces);
    renderWorkspaceDock();
    return ws;
  }

  function deleteWorkspace(wsId) {
    if (workspaces.length <= 1) return;
    const fallback = workspaces.find((w) => w.id !== wsId);
    if (!fallback) return;
    if (win.gBrowser) {
      for (const t of win.gBrowser.tabs) {
        if (t.dataset.ondeWorkspace === wsId) t.dataset.ondeWorkspace = fallback.id;
      }
    }
    workspaces = workspaces.filter((w) => w.id !== wsId);
    saveWorkspaces(workspaces);
    if (activeWorkspaceId === wsId) {
      activeWorkspaceId = fallback.id;
      setStrPref("onde.activeWorkspace", activeWorkspaceId);
    }
    applyWorkspaceFilter(true);
  }

  function renderWorkspaceDock() {
    const dock = doc.getElementById("onde-ws-dock");
    if (!dock) return;
    dock.textContent = "";

    for (const ws of workspaces) {
      const pill = el("button", {
        class: "onde-ws-pill",
        title: `${ws.name}${workspaces.length > 1 ? " (clic droit : vue Espaces)" : ""}`,
        "data-active": ws.id === activeWorkspaceId ? "true" : "false",
      });
      if (ws.emoji) {
        pill.appendChild(el("span", { textContent: ws.emoji, style: "font-size:13px;line-height:1;" }));
      } else {
        pill.appendChild(icon(ws.icon || "onde", 16));
      }

      pill.addEventListener("click", () => switchWorkspace(ws.id));
      pill.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        openOndeLibrary("spaces");
      });
      dock.appendChild(pill);
    }
  }

  let selectedModalColor = WORKSPACE_SWATCHES[0];
  let selectedModalIcon = WORKSPACE_ICONS[0];

  function setupWorkspaceModal() {
    if (doc.getElementById("onde-ws-modal")) return;
    const modal = el("div", { id: "onde-ws-modal" });
    modal.appendChild(el("div", { textContent: "Nouvel espace", style: "font-weight:600;font-size:16px;" }));

    const input = el("input", { id: "onde-ws-input", type: "text", placeholder: "Nom de l'espace…" });

    const iconsRow = el("div", { id: "onde-ws-icons" });
    for (const ic of WORKSPACE_ICONS) {
      const b = el("button", {
        class: "onde-ws-pill",
        "data-icon": ic,
        "data-active": ic === selectedModalIcon ? "true" : "false",
      });
      b.appendChild(icon(ic, 16));
      b.addEventListener("click", () => {
        selectedModalIcon = ic;
        for (const c of iconsRow.children) {
          c.setAttribute("data-active", c.getAttribute("data-icon") === ic ? "true" : "false");
        }
      });
      iconsRow.appendChild(b);
    }

    const colorsRow = el("div", { id: "onde-ws-colors" });
    for (const col of WORKSPACE_SWATCHES) {
      const sw = el("button", {
        class: "onde-color-swatch",
        "data-color": col,
        "data-selected": col === selectedModalColor ? "true" : "false",
      });
      sw.style.backgroundColor = col;
      sw.addEventListener("click", () => {
        selectedModalColor = col;
        for (const c of colorsRow.children) {
          c.setAttribute("data-selected", c.getAttribute("data-color") === col ? "true" : "false");
        }
      });
      colorsRow.appendChild(sw);
    }

    const actions = el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:8px;" });
    const allSpacesBtn = el("button", { class: "onde-modal-btn", textContent: "Colonnes…" });
    const rightActs = el("div", { style: "display:flex;gap:8px;" });
    const cancelBtn = el("button", { class: "onde-modal-btn", textContent: "Annuler" });
    const createBtn = el("button", { class: "onde-modal-btn onde-modal-btn-primary", textContent: "Créer" });

    const closeModal = () => { modal.removeAttribute("data-open"); input.value = ""; };
    const submit = () => {
      const name = input.value.trim();
      if (!name) return;
      const ws = createWorkspace({ name, color: selectedModalColor, iconName: selectedModalIcon });
      closeModal();
      switchWorkspace(ws.id);
    };

    allSpacesBtn.addEventListener("click", () => { closeModal(); openOndeLibrary("spaces"); });
    cancelBtn.addEventListener("click", closeModal);
    createBtn.addEventListener("click", submit);
    input.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") submit();
      if (ev.key === "Escape") closeModal();
    });

    rightActs.appendChild(cancelBtn);
    rightActs.appendChild(createBtn);
    actions.appendChild(allSpacesBtn);
    actions.appendChild(rightActs);
    modal.appendChild(input);
    modal.appendChild(iconsRow);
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
  // 4. Épinglés, Dossiers & Sous-dossiers dans la barre latérale (Point 3)
  // ========================================================================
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

    if (pinnedTabs.length === 0) {
      sec.setAttribute("data-empty", "true");
      return;
    }
    sec.removeAttribute("data-empty");

    for (const tab of pinnedTabs) {
      const url = tab.linkedBrowser?.currentURI?.spec || "";
      const tile = el("button", {
        class: "onde-pin-tile",
        "data-active": tab === win.gBrowser.selectedTab ? "true" : "false",
        title: `${tab.dataset.ondeCustomTitle || tab.label || "Onglet épinglé"} (clic droit : désépingler)`,
      });
      tile.appendChild(favNode(url, tab.getAttribute("image") || ""));
      tile.addEventListener("click", () => { win.gBrowser.selectedTab = tab; });
      tile.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        try { win.gBrowser.unpinTab(tab); } catch {}
        renderPinnedSection();
      });
      sec.appendChild(tile);
    }
  }

  let pendingFolderTab = null;
  let pendingParentFolderId = "";

  function setupFolderModal() {
    if (doc.getElementById("onde-folder-modal")) return;
    const modal = el("div", { id: "onde-folder-modal" });
    const titleEl = el("div", { id: "onde-folder-modal-title", textContent: "Nouveau dossier", style: "font-weight:600;font-size:16px;" });
    const input = el("input", { id: "onde-folder-input", type: "text", placeholder: "Nom du dossier…" });
    const actions = el("div", { style: "display:flex;justify-content:flex-end;gap:8px;" });
    const cancelBtn = el("button", { class: "onde-modal-btn", textContent: "Annuler" });
    const createBtn = el("button", { class: "onde-modal-btn onde-modal-btn-primary", textContent: "Créer" });

    const closeModal = () => {
      modal.removeAttribute("data-open");
      input.value = "";
      pendingFolderTab = null;
      pendingParentFolderId = "";
    };

    const submit = () => {
      const name = input.value.trim();
      if (!name) return;
      const folder = {
        id: "fld-" + Date.now(),
        name,
        parentId: pendingParentFolderId || "",
        workspaceId: activeWorkspaceId,
        collapsed: false,
      };
      folders.push(folder);
      saveFolders();
      if (pendingFolderTab && !pendingFolderTab.pinned) {
        pendingFolderTab.dataset.ondeFolderId = folder.id;
        pendingFolderTab.setAttribute("onde-folder-hidden", "true");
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
    modal.appendChild(titleEl);
    modal.appendChild(input);
    modal.appendChild(actions);
    root.appendChild(modal);
  }

  function openFolderModal(tabForFolder = null, parentFolderId = "") {
    setupFolderModal();
    pendingFolderTab = tabForFolder;
    pendingParentFolderId = parentFolderId || "";
    const modal = doc.getElementById("onde-folder-modal");
    const titleEl = doc.getElementById("onde-folder-modal-title");
    const input = doc.getElementById("onde-folder-input");
    if (!modal || !input) return;
    if (titleEl) titleEl.textContent = parentFolderId ? "Nouveau sous-dossier" : "Nouveau dossier";
    modal.setAttribute("data-open", "true");
    input.value = "";
    input.focus();
  }

  function deleteFolderRecursive(folderId) {
    const toDelete = new Set([folderId]);
    let added = true;
    while (added) {
      added = false;
      for (const f of folders) {
        if (f.parentId && toDelete.has(f.parentId) && !toDelete.has(f.id)) {
          toDelete.add(f.id);
          added = true;
        }
      }
    }
    if (win.gBrowser) {
      for (const t of win.gBrowser.tabs) {
        if (t.dataset.ondeFolderId && toDelete.has(t.dataset.ondeFolderId)) {
          delete t.dataset.ondeFolderId;
          t.removeAttribute("onde-folder-hidden");
        }
      }
    }
    folders = folders.filter((f) => !toDelete.has(f.id));
    saveFolders();
    renderFoldersSection();
  }

  function renderFolderNode(folder, wsFolders) {
    const group = el("div", { class: "onde-folder-group" });
    const header = el("div", {
      class: "onde-sidebar-row onde-folder-header",
      title: `${folder.name} (clic : plier/déplier · clic droit : supprimer)`,
    });

    const icWrap = el("span", { class: "onde-row-icon" });
    icWrap.appendChild(icon(folder.collapsed ? "folder" : "folderOpen", 16));
    header.appendChild(icWrap);
    header.appendChild(el("span", { class: "onde-row-label", textContent: folder.name }));

    const acts = el("span", { class: "onde-folder-actions" });
    const subBtn = el("button", {
      class: "onde-mini-icon-btn",
      title: "Créer un sous-dossier",
    });
    subBtn.appendChild(icon("folder", 12));
    subBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      openFolderModal(null, folder.id);
    });

    const addTabBtn = el("button", {
      class: "onde-mini-icon-btn",
      title: "Ranger l'onglet actif ici",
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

    acts.appendChild(subBtn);
    acts.appendChild(addTabBtn);
    header.appendChild(acts);

    header.addEventListener("click", () => {
      folder.collapsed = !folder.collapsed;
      saveFolders();
      renderFoldersSection();
    });

    header.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      deleteFolderRecursive(folder.id);
    });

    group.appendChild(header);

    if (!folder.collapsed) {
      const childrenWrap = el("div", { class: "onde-folder-children" });

      // Sous-dossiers enfants
      const subFolders = wsFolders.filter((f) => f.parentId === folder.id);
      for (const sf of subFolders) {
        childrenWrap.appendChild(renderFolderNode(sf, wsFolders));
      }

      // Onglets rangés dans ce dossier
      const folderTabs = Array.from(win.gBrowser.tabs).filter(
        (t) => t.dataset.ondeFolderId === folder.id && !t.closing && t.getAttribute("onde-ws-hidden") !== "true"
      );
      for (const tab of folderTabs) {
        const url = tab.linkedBrowser?.currentURI?.spec || "";
        const itemRow = el("button", {
          class: "onde-sidebar-row",
          "data-active": tab === win.gBrowser.selectedTab ? "true" : "false",
          title: `${tab.label || "Onglet"} (clic droit : sortir du dossier)`,
        });
        itemRow.appendChild(favNode(url, tab.getAttribute("image") || ""));
        itemRow.appendChild(el("span", { class: "onde-row-label", textContent: tab.dataset.ondeCustomTitle || tab.label || "Onglet" }));

        const closeBtn = el("button", { class: "onde-mini-icon-btn", title: "Fermer l'onglet", textContent: "×" });
        closeBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          try { win.gBrowser.removeTab(tab); } catch {}
        });
        itemRow.appendChild(closeBtn);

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

    return group;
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

    const rootFolders = wsFolders.filter((f) => !f.parentId || !validIds.has(f.parentId));
    for (const rf of rootFolders) {
      sec.appendChild(renderFolderNode(rf, wsFolders));
    }
  }

  // ========================================================================
  // 5. Navigation : Accueil, Bibliothèque Ctrl+H, Paramètres, Effacer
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

  function openOrFocusSpecialTab(baseUrl, hash = "") {
    if (!win.gBrowser) return;
    const fullUrl = hash ? `${baseUrl}#${hash}` : baseUrl;
    const existing = Array.from(win.gBrowser.tabs).find(
      (t) => t.linkedBrowser?.currentURI?.spec?.startsWith(baseUrl)
    );
    if (existing) {
      if (existing.dataset.ondeWorkspace && existing.dataset.ondeWorkspace !== activeWorkspaceId) {
        switchWorkspace(existing.dataset.ondeWorkspace);
      }
      win.gBrowser.selectedTab = existing;
      if (hash && existing.linkedBrowser) {
        try {
          existing.linkedBrowser.loadURI(Services.io.newURI(fullUrl), {
            triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
          });
        } catch {}
      }
    } else {
      const t = win.gBrowser.addTrustedTab(fullUrl);
      t.dataset.ondeWorkspace = activeWorkspaceId;
      win.gBrowser.selectedTab = t;
    }
  }

  function openOndeLibrary(section = "history") {
    openOrFocusSpecialTab(ONDE_LIBRARY_URL, section);
  }

  function openOndeSettings() {
    openOrFocusSpecialTab(ONDE_SETTINGS_URL);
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

  // ========================================================================
  // 6. Menu du site à droite de la barre d'adresse (Point 2 / image 2)
  // ========================================================================
  async function isCurrentUrlBookmarked(url) {
    if (!url || !/^https?:/i.test(url)) return false;
    try {
      const { PlacesUtils } = ChromeUtils.importESModule("resource://gre/modules/PlacesUtils.sys.mjs");
      const bm = await PlacesUtils.bookmarks.fetch({ url });
      return !!bm;
    } catch {
      return false;
    }
  }

  async function toggleCurrentUrlBookmark() {
    const br = win.gBrowser?.selectedBrowser;
    const url = br?.currentURI?.spec || "";
    if (!url || !/^https?:/i.test(url)) return false;
    try {
      const { PlacesUtils } = ChromeUtils.importESModule("resource://gre/modules/PlacesUtils.sys.mjs");
      const existing = await PlacesUtils.bookmarks.fetch({ url });
      if (existing) {
        await PlacesUtils.bookmarks.remove(existing);
        return false;
      }
      await PlacesUtils.bookmarks.insert({
        parentGuid: PlacesUtils.bookmarks.unfiledGuid,
        url,
        title: win.gBrowser?.selectedTab?.label || url,
      });
      return true;
    } catch {
      return false;
    }
  }

  function setupSitePopover() {
    if (doc.getElementById("onde-site-popover")) return;
    const pop = el("div", { id: "onde-site-popover" });
    root.appendChild(pop);

    doc.addEventListener("mousedown", (ev) => {
      const btn = doc.getElementById("onde-site-menu-btn");
      if (
        pop.getAttribute("data-open") === "true" &&
        !pop.contains(ev.target) &&
        (!btn || !btn.contains(ev.target))
      ) {
        pop.removeAttribute("data-open");
        if (btn) btn.removeAttribute("data-active");
      }
    });
  }

  async function openSitePopover() {
    setupSitePopover();
    const pop = doc.getElementById("onde-site-popover");
    const anchor = doc.getElementById("onde-site-menu-btn");
    if (!pop || !anchor) return;

    if (pop.getAttribute("data-open") === "true") {
      pop.removeAttribute("data-open");
      anchor.removeAttribute("data-active");
      return;
    }

    pop.textContent = "";
    const br = win.gBrowser?.selectedBrowser;
    const spec = br?.currentURI?.spec || "";
    let host = "";
    try { host = new URL(spec).hostname; } catch {}

    // 1) Grille 4 actions : Partager, Capture, Favori, Autorisations
    const quickGrid = el("div", { class: "onde-site-grid4" });

    const shareBtn = el("button", { class: "onde-site-tile", title: "Partager / Copier le lien" });
    shareBtn.appendChild(icon("share", 16));
    shareBtn.addEventListener("click", () => {
      try {
        Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(spec);
        shareBtn.setAttribute("data-active", "true");
        shareBtn.title = "Lien copié !";
      } catch {}
    });

    const shotBtn = el("button", { class: "onde-site-tile", title: "Capture d'écran" });
    shotBtn.appendChild(icon("screenshot", 16));
    shotBtn.addEventListener("click", () => {
      pop.removeAttribute("data-open");
      anchor.removeAttribute("data-active");
      const cmd = doc.getElementById("Browser:Screenshot");
      if (cmd && cmd.doCommand) cmd.doCommand();
    });

    const bmBtn = el("button", { class: "onde-site-tile", title: "Ajouter aux favoris" });
    const bookmarked = await isCurrentUrlBookmarked(spec);
    if (bookmarked) bmBtn.setAttribute("data-active", "true");
    bmBtn.appendChild(icon(bookmarked ? "bookmarkFilled" : "bookmark", 16));
    bmBtn.addEventListener("click", async () => {
      const state = await toggleCurrentUrlBookmark();
      bmBtn.textContent = "";
      bmBtn.setAttribute("data-active", state ? "true" : "false");
      bmBtn.appendChild(icon(state ? "bookmarkFilled" : "bookmark", 16));
    });

    const permBtn = el("button", { class: "onde-site-tile", title: "Autorisations du site" });
    permBtn.appendChild(icon("settings", 16));
    permBtn.addEventListener("click", () => {
      pop.removeAttribute("data-open");
      anchor.removeAttribute("data-active");
      if (typeof win.BrowserPageInfo === "function") win.BrowserPageInfo(spec, "permTab");
    });

    quickGrid.appendChild(shareBtn);
    quickGrid.appendChild(shotBtn);
    quickGrid.appendChild(bmBtn);
    quickGrid.appendChild(permBtn);
    pop.appendChild(quickGrid);

    // 2) Contrôle du Zoom
    const zoomRow = el("div", { class: "onde-site-zoom-row" });
    zoomRow.appendChild(el("span", { textContent: "Zoom de la page", style: "font-weight:500;" }));
    const zoomCtrls = el("div", { style: "display:inline-flex;align-items:center;gap:4px;" });
    const zOut = el("button", { class: "onde-modal-btn", textContent: "−" });
    const zVal = el("button", {
      class: "onde-modal-btn",
      textContent: `${Math.round((win.ZoomManager?.zoom || 1) * 100)}%`,
      title: "Réinitialiser à 100 %",
    });
    const zIn = el("button", { class: "onde-modal-btn", textContent: "+" });
    const refreshZoom = () => { zVal.textContent = `${Math.round((win.ZoomManager?.zoom || 1) * 100)}%`; };
    zOut.addEventListener("click", () => { if (win.FullZoom) win.FullZoom.reduce(); refreshZoom(); });
    zVal.addEventListener("click", () => { if (win.FullZoom) win.FullZoom.reset(); refreshZoom(); });
    zIn.addEventListener("click", () => { if (win.FullZoom) win.FullZoom.enlarge(); refreshZoom(); });
    zoomCtrls.appendChild(zOut);
    zoomCtrls.appendChild(zVal);
    zoomCtrls.appendChild(zIn);
    zoomRow.appendChild(zoomCtrls);
    pop.appendChild(zoomRow);

    // 3) Extensions épinglées + bouton "+" d'ajout d'extension
    pop.appendChild(el("div", { class: "onde-site-sec-title", textContent: "Extensions" }));
    const extGrid = el("div", { class: "onde-site-grid4" });
    try {
      const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
      const addons = await AddonManager.getAddonsByTypes(["extension"]);
      const activeAddons = addons.filter((a) => a.isActive && !a.isSystem);
      for (const addon of activeAddons.slice(0, 7)) {
        const tile = el("button", { class: "onde-site-tile", title: addon.name });
        if (addon.iconURL) {
          tile.appendChild(el("img", { src: addon.iconURL, alt: "" }));
        } else {
          tile.appendChild(icon("extension", 16));
        }
        tile.addEventListener("click", () => {
          pop.removeAttribute("data-open");
          anchor.removeAttribute("data-active");
          // Chercher le bouton WebExtension correspondant ou ouvrir about:addons
          const extBtn = doc.querySelector(`toolbarbutton[data-extensionid="${addon.id}"]`);
          if (extBtn) extBtn.click();
          else openOrFocusSpecialTab("about:addons");
        });
        extGrid.appendChild(tile);
      }
    } catch {}

    const addExtTile = el("button", { class: "onde-site-tile", title: "Ajouter une extension" });
    addExtTile.appendChild(icon("plus", 16));
    addExtTile.addEventListener("click", () => {
      pop.removeAttribute("data-open");
      anchor.removeAttribute("data-active");
      const t = win.gBrowser.addTrustedTab("https://addons.mozilla.org/fr/firefox/extensions/");
      t.dataset.ondeWorkspace = activeWorkspaceId;
      win.gBrowser.selectedTab = t;
    });
    extGrid.appendChild(addExtTile);
    pop.appendChild(extGrid);

    // 4) Autorisations & Effacer les cookies du site
    const actionsWrap = el("div", { class: "onde-site-perms" });
    if (host) {
      const clearCookiesBtn = el("button", { class: "onde-site-action-row" });
      const leftSpan = el("span", { style: "display:inline-flex;align-items:center;gap:8px;" });
      leftSpan.appendChild(icon("cookie", 16));
      const lblSpan = el("span", { textContent: `Effacer les cookies (${host})` });
      leftSpan.appendChild(lblSpan);
      clearCookiesBtn.appendChild(leftSpan);
      clearCookiesBtn.addEventListener("click", () => {
        try {
          Services.clearData.deleteDataFromHost(
            host,
            true,
            Ci.nsIClearDataService.CLEAR_COOKIES | Ci.nsIClearDataService.CLEAR_DOM_STORAGES,
            () => {}
          );
        } catch {}
        lblSpan.textContent = "Cookies et stockage effacés";
      });
      actionsWrap.appendChild(clearCookiesBtn);
    }
    pop.appendChild(actionsWrap);

    // 5) État de la connexion (Sécurisée ou non)
    const statusRow = el("div", { class: "onde-site-status-row" });
    const isSecure = spec.startsWith("https:") || spec.startsWith("chrome:") || spec.startsWith("about:");
    const secPill = el("span", {
      class: "onde-sec-pill",
      "data-secure": isSecure ? "true" : "false",
    });
    secPill.appendChild(icon(isSecure ? "shieldLock" : "shieldAlert", 14));
    secPill.appendChild(el("span", { textContent: isSecure ? "Connexion sécurisée" : "Non sécurisé" }));
    statusRow.appendChild(secPill);

    const moreInfoBtn = el("button", { class: "onde-site-tile", style: "width:32px;height:28px;", title: "Détails de sécurité et autorisations" });
    moreInfoBtn.appendChild(icon("overflow", 16));
    moreInfoBtn.addEventListener("click", () => {
      pop.removeAttribute("data-open");
      anchor.removeAttribute("data-active");
      if (typeof win.BrowserPageInfo === "function") win.BrowserPageInfo(spec, "securityTab");
    });
    statusRow.appendChild(moreInfoBtn);
    pop.appendChild(statusRow);

    const r = anchor.getBoundingClientRect();
    pop.style.top = `${Math.round(r.bottom + 8)}px`;
    pop.style.left = `${Math.max(12, Math.min(win.innerWidth - 308, Math.round(r.right - 296)))}px`;
    pop.setAttribute("data-open", "true");
    anchor.setAttribute("data-active", "true");
  }

  // ========================================================================
  // 7.Barre d'outils personnalisable par Glisser-Déposer (Point 10 / image 9)
  // ========================================================================
  function loadToolbarLayout() {
    try {
      const raw = getStrPref("onde.toolbarLayout", "");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.left) && Array.isArray(parsed.right)) {
          return {
            left: parsed.left,
            right: parsed.right,
            overflow: Array.isArray(parsed.overflow) ? parsed.overflow : [],
          };
        }
      }
    } catch {}
    return {
      left: DEFAULT_TOOLBAR_LAYOUT.left.slice(),
      right: DEFAULT_TOOLBAR_LAYOUT.right.slice(),
      overflow: [],
    };
  }

  let toolbarLayout = loadToolbarLayout();
  let isCustomizingToolbar = false;
  let draggedToolbarItemId = "";

  function saveToolbarLayout() {
    setStrPref("onde.toolbarLayout", JSON.stringify(toolbarLayout));
  }

  function runToolbarCommand(itemId) {
    switch (itemId) {
      case "home": goOndeHome(); break;
      case "sidebar": applyCompactMode(!compactMode); break;
      case "library": openOndeLibrary("history"); break;
      case "back": if (win.gBrowser?.canGoBack) win.gBrowser.goBack(); break;
      case "forward": if (win.gBrowser?.canGoForward) win.gBrowser.goForward(); break;
      case "reload":
        if (win.BrowserCommands?.reload) win.BrowserCommands.reload();
        else if (win.gBrowser) win.gBrowser.reload();
        break;
      case "newtab": openOndeNewTab(); break;
      case "downloads": openOndeLibrary("downloads"); break;
      case "spaces": openOndeLibrary("spaces"); break;
      case "splitH": openSplitPresetPopover(doc.getElementById("onde-tbtn-splitH")); break;
      case "screenshot": {
        const cmd = doc.getElementById("Browser:Screenshot");
        if (cmd?.doCommand) cmd.doCommand();
        break;
      }
      case "extensions": openOrFocusSpecialTab("about:addons"); break;
      case "settings": openOndeSettings(); break;
    }
  }

  function moveToolbarItem(itemId, targetZone, beforeId = "") {
    if (!itemId) return;
    for (const z of ["left", "right", "overflow"]) {
      toolbarLayout[z] = toolbarLayout[z].filter((id) => id !== itemId);
    }
    if (targetZone === "reserve") {
      saveToolbarLayout();
      renderToolbarSlots();
      renderToolbarCustomizerBody();
      return;
    }
    const list = toolbarLayout[targetZone];
    if (!list) return;
    const idx = beforeId ? list.indexOf(beforeId) : -1;
    if (idx >= 0) list.splice(idx, 0, itemId);
    else list.push(itemId);
    saveToolbarLayout();
    renderToolbarSlots();
    renderToolbarCustomizerBody();
  }

  function makeToolbarBtnNode(itemId) {
    const def = ALL_TOOLBAR_ITEMS.find((i) => i.id === itemId);
    if (!def) return null;
    const b = el("button", {
      id: `onde-tbtn-${def.id}`,
      class: "onde-top-btn",
      title: def.label,
      "data-item-id": def.id,
      draggable: isCustomizingToolbar ? "true" : "false",
    });
    b.appendChild(icon(def.icon, 16));
    if (def.id === "sidebar" && !compactMode) b.setAttribute("data-active", "true");

    b.addEventListener("click", () => {
      if (isCustomizingToolbar) return;
      runToolbarCommand(def.id);
    });

    b.addEventListener("dragstart", (ev) => {
      if (!isCustomizingToolbar) { ev.preventDefault(); return; }
      draggedToolbarItemId = def.id;
      if (ev.dataTransfer) ev.dataTransfer.setData("text/plain", def.id);
    });

    b.addEventListener("dragover", (ev) => {
      if (isCustomizingToolbar) ev.preventDefault();
    });

    b.addEventListener("drop", (ev) => {
      if (!isCustomizingToolbar || !draggedToolbarItemId) return;
      ev.preventDefault();
      ev.stopPropagation();
      const parentZone = b.parentNode?.id === "onde-toolbar-left" ? "left" : "right";
      moveToolbarItem(draggedToolbarItemId, parentZone, def.id);
      draggedToolbarItemId = "";
    });

    return b;
  }

  function renderToolbarSlots() {
    const leftSlot = doc.getElementById("onde-toolbar-left");
    const rightSlot = doc.getElementById("onde-toolbar-right");
    const ovfBtn = doc.getElementById("onde-toolbar-overflow-btn");
    if (!leftSlot || !rightSlot) return;

    leftSlot.textContent = "";
    rightSlot.textContent = "";

    for (const id of toolbarLayout.left) {
      const node = makeToolbarBtnNode(id);
      if (node) leftSlot.appendChild(node);
    }
    for (const id of toolbarLayout.right) {
      const node = makeToolbarBtnNode(id);
      if (node) rightSlot.appendChild(node);
    }

    if (ovfBtn) {
      ovfBtn.style.display = toolbarLayout.overflow.length > 0 ? "inline-flex" : "none";
    }
    syncNavButtons();
  }

  function setupToolbarCustomizer() {
    if (doc.getElementById("onde-toolbar-customizer")) return;
    const sheet = el("div", { id: "onde-toolbar-customizer" });
    root.appendChild(sheet);

    const ovfMenu = el("div", { id: "onde-toolbar-overflow-menu" });
    root.appendChild(ovfMenu);
    doc.addEventListener("mousedown", (ev) => {
      const ovfBtn = doc.getElementById("onde-toolbar-overflow-btn");
      if (
        ovfMenu.getAttribute("data-open") === "true" &&
        !ovfMenu.contains(ev.target) &&
        (!ovfBtn || !ovfBtn.contains(ev.target))
      ) {
        ovfMenu.removeAttribute("data-open");
      }
    });
  }

  function renderToolbarCustomizerBody() {
    const sheet = doc.getElementById("onde-toolbar-customizer");
    if (!sheet) return;
    sheet.textContent = "";

    const hdr = el("div", { class: "onde-tc-header" });
    const titleWrap = el("div");
    titleWrap.appendChild(el("div", { class: "onde-tc-title", textContent: "Personnaliser la barre d'outils" }));
    titleWrap.appendChild(el("div", {
      textContent: "Glissez-déposez des boutons entre la barre supérieure, la réserve et le menu de débordement.",
      style: "font-size:12px;color:var(--text-secondary);margin-top:4px;",
    }));

    const hdrBtns = el("div", { style: "display:flex;gap:8px;" });
    const resetBtn = el("button", { class: "onde-modal-btn", textContent: "Restaurer par défaut" });
    resetBtn.addEventListener("click", () => {
      toolbarLayout = {
        left: DEFAULT_TOOLBAR_LAYOUT.left.slice(),
        right: DEFAULT_TOOLBAR_LAYOUT.right.slice(),
        overflow: [],
      };
      saveToolbarLayout();
      renderToolbarSlots();
      renderToolbarCustomizerBody();
    });

    const doneBtn = el("button", { class: "onde-modal-btn onde-modal-btn-primary", textContent: "Terminé" });
    doneBtn.addEventListener("click", () => toggleToolbarCustomizer(false));

    hdrBtns.appendChild(resetBtn);
    hdrBtns.appendChild(doneBtn);
    hdr.appendChild(titleWrap);
    hdr.appendChild(hdrBtns);
    sheet.appendChild(hdr);

    const usedIds = new Set([...toolbarLayout.left, ...toolbarLayout.right, ...toolbarLayout.overflow]);
    const reserveItems = ALL_TOOLBAR_ITEMS.filter((it) => !usedIds.has(it.id));

    sheet.appendChild(el("div", { class: "onde-site-sec-title", textContent: "Réserve de boutons (glisser vers la barre)" }));
    const reserveGrid = el("div", { class: "onde-tc-palette" });
    reserveGrid.addEventListener("dragover", (ev) => ev.preventDefault());
    reserveGrid.addEventListener("drop", (ev) => {
      ev.preventDefault();
      if (draggedToolbarItemId) {
        moveToolbarItem(draggedToolbarItemId, "reserve");
        draggedToolbarItemId = "";
      }
    });

    if (reserveItems.length === 0) {
      reserveGrid.appendChild(el("div", {
        textContent: "Tous les boutons sont placés. Glissez un bouton de la barre ici pour le ranger.",
        style: "font-size:12px;color:var(--text-secondary);grid-column:1/-1;padding:12px;",
      }));
    } else {
      for (const item of reserveItems) {
        const card = el("div", { class: "onde-tc-item", draggable: "true" });
        card.appendChild(icon(item.icon, 16));
        card.appendChild(el("span", { textContent: item.label }));
        card.addEventListener("dragstart", (ev) => {
          draggedToolbarItemId = item.id;
          if (ev.dataTransfer) ev.dataTransfer.setData("text/plain", item.id);
        });
        card.addEventListener("click", () => moveToolbarItem(item.id, "right"));
        reserveGrid.appendChild(card);
      }
    }
    sheet.appendChild(reserveGrid);

    sheet.appendChild(el("div", { class: "onde-site-sec-title", textContent: "Menu de débordement (»)" }));
    const ovfGrid = el("div", { class: "onde-tc-palette" });
    ovfGrid.addEventListener("dragover", (ev) => ev.preventDefault());
    ovfGrid.addEventListener("drop", (ev) => {
      ev.preventDefault();
      if (draggedToolbarItemId) {
        moveToolbarItem(draggedToolbarItemId, "overflow");
        draggedToolbarItemId = "";
      }
    });

    if (toolbarLayout.overflow.length === 0) {
      ovfGrid.appendChild(el("div", {
        textContent: "Glissez ici les boutons secondaires à regrouper dans le menu de débordement.",
        style: "font-size:12px;color:var(--text-secondary);grid-column:1/-1;padding:12px;",
      }));
    } else {
      for (const id of toolbarLayout.overflow) {
        const def = ALL_TOOLBAR_ITEMS.find((i) => i.id === id);
        if (!def) continue;
        const card = el("div", { class: "onde-tc-item", draggable: "true" });
        card.appendChild(icon(def.icon, 16));
        card.appendChild(el("span", { textContent: def.label }));
        card.addEventListener("dragstart", (ev) => {
          draggedToolbarItemId = def.id;
          if (ev.dataTransfer) ev.dataTransfer.setData("text/plain", def.id);
        });
        ovfGrid.appendChild(card);
      }
    }
    sheet.appendChild(ovfGrid);
  }

  function toggleToolbarCustomizer(forceOpen) {
    setupToolbarCustomizer();
    const sheet = doc.getElementById("onde-toolbar-customizer");
    if (!sheet) return;
    isCustomizingToolbar = typeof forceOpen === "boolean" ? forceOpen : !isCustomizingToolbar;
    root.setAttribute("onde-customizing-toolbar", isCustomizingToolbar ? "true" : "false");
    if (isCustomizingToolbar) {
      sheet.setAttribute("data-open", "true");
      renderToolbarSlots();
      renderToolbarCustomizerBody();
    } else {
      sheet.removeAttribute("data-open");
      renderToolbarSlots();
    }
  }

  // ========================================================================
  // 8. Montage de la barre du haut & de la barre latérale (Points 3, 6, 10)
  // ========================================================================
  function syncNavButtons() {
    const backBtn = doc.getElementById("onde-tbtn-back");
    const fwdBtn = doc.getElementById("onde-tbtn-forward");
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
    maxBtn.appendChild(icon(isMax ? "restore" : "maximize", 16));
  }

  function shortenUrlbarPlaceholder() {
    try {
      const input = doc.getElementById("urlbar-input") || doc.querySelector("#urlbar input");
      if (!input) return;
      const text = "Rechercher ou ouvrir une adresse…";
      input.setAttribute("placeholder", text);
      if (!input.__ondePlaceholderObs) {
        input.__ondePlaceholderObs = new win.MutationObserver(() => {
          if (input.getAttribute("placeholder") !== text) input.setAttribute("placeholder", text);
        });
        input.__ondePlaceholderObs.observe(input, { attributes: true, attributeFilter: ["placeholder"] });
      }
    } catch {}
  }

  function setupQuickMenu() {
    if (doc.getElementById("onde-quick-menu")) return;
    const menu = el("div", { id: "onde-quick-menu" });

    const items = [
      { label: "Recherche rapide (onglet actuel)", hint: "Ctrl+K", run: () => openPalette("quick") },
      { label: "Bibliothèque & Historique", hint: "Ctrl+H", run: () => openOndeLibrary("history") },
      { label: "Vue Espaces en colonnes", run: () => openOndeLibrary("spaces") },
      { label: "Nouveau dossier d'onglets…", run: () => openFolderModal(win.gBrowser?.selectedTab) },
      { label: "Épingler / Désépingler l'onglet", run: pinOrUnpinActiveTab },
      { sep: true },
      { label: "Écran partagé — Dispositions…", hint: "Ctrl+Alt+S", run: () => openSplitPresetPopover() },
      { label: "Écran partagé — Grille de 4 (2 × 2)", run: () => applySplitPreset("4-grid") },
      { label: "Basculer mode Clair / Sombre", run: () => { if (win.OndeCustomizer) win.OndeCustomizer.toggleThemeQuick(); } },
      { sep: true },
      { label: "Personnaliser la barre d'outils…", run: () => toggleToolbarCustomizer(true) },
      { label: "Paramètres d'Onde", run: openOndeSettings },
    ];

    for (const it of items) {
      if (it.sep) {
        menu.appendChild(el("div", { class: "onde-qmenu-sep" }));
        continue;
      }
      const btn = el("button", { class: "onde-qmenu-item" });
      btn.appendChild(el("span", { textContent: it.label }));
      if (it.hint) btn.appendChild(el("span", { class: "onde-qmenu-hint", textContent: it.hint }));
      btn.addEventListener("click", () => {
        menu.removeAttribute("data-open");
        it.run();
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

  function mountTopBar() {
    const navBar = doc.getElementById("nav-bar");
    if (!navBar || doc.getElementById("onde-top-bar")) return;

    const bar = el("div", { id: "onde-top-bar" });
    bar.addEventListener("contextmenu", (ev) => {
      if (ev.target === bar) {
        ev.preventDefault();
        toggleToolbarCustomizer(true);
      }
    });

    const leftSlot = el("div", { id: "onde-toolbar-left" });
    const rightSlot = el("div", { id: "onde-toolbar-right" });

    for (const [zone, node] of [["left", leftSlot], ["right", rightSlot]]) {
      node.addEventListener("dragover", (ev) => {
        if (isCustomizingToolbar) ev.preventDefault();
      });
      node.addEventListener("drop", (ev) => {
        if (!isCustomizingToolbar || !draggedToolbarItemId) return;
        ev.preventDefault();
        moveToolbarItem(draggedToolbarItemId, zone);
        draggedToolbarItemId = "";
      });
    }

    // Galet central : barre d'adresse + bouton Menu du site à droite
    const urlShell = el("div", { id: "onde-urlbar-shell" });
    const urlSlot = el("div", { id: "onde-top-urlbar" });
    const urlbarContainer = doc.getElementById("urlbar-container");
    if (urlbarContainer) urlSlot.appendChild(urlbarContainer);

    const siteMenuBtn = el("button", {
      id: "onde-site-menu-btn",
      title: "Menu du site (Partage, Capture, Extensions, Sécurité, Cookies…)",
    });
    siteMenuBtn.appendChild(icon("siteTune", 16));
    siteMenuBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      openSitePopover();
    });

    urlShell.appendChild(urlSlot);
    urlShell.appendChild(siteMenuBtn);

    // Bouton de débordement (»)
    const ovfBtn = el("button", {
      id: "onde-toolbar-overflow-btn",
      class: "onde-top-btn",
      title: "Outils supplémentaires",
      style: "display:none;",
    });
    ovfBtn.appendChild(icon("overflow", 16));
    ovfBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      setupToolbarCustomizer();
      const m = doc.getElementById("onde-toolbar-overflow-menu");
      if (!m) return;
      if (m.getAttribute("data-open") === "true") {
        m.removeAttribute("data-open");
        return;
      }
      m.textContent = "";
      for (const id of toolbarLayout.overflow) {
        const def = ALL_TOOLBAR_ITEMS.find((i) => i.id === id);
        if (!def) continue;
        const row = el("button", { class: "onde-qmenu-item" });
        const left = el("span", { style: "display:inline-flex;align-items:center;gap:8px;" });
        left.appendChild(icon(def.icon, 16));
        left.appendChild(el("span", { textContent: def.label }));
        row.appendChild(left);
        row.addEventListener("click", () => {
          m.removeAttribute("data-open");
          runToolbarCommand(def.id);
        });
        m.appendChild(row);
      }
      const r = ovfBtn.getBoundingClientRect();
      m.style.top = `${Math.round(r.bottom + 6)}px`;
      m.style.right = `${Math.max(8, Math.round(win.innerWidth - r.right))}px`;
      m.setAttribute("data-open", "true");
    });

    // Menu principal Onde
    const btnMenu = el("button", { id: "onde-menu-btn", class: "onde-top-btn", title: "Menu Onde" });
    btnMenu.appendChild(icon("menu", 16));
    btnMenu.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const qm = doc.getElementById("onde-quick-menu");
      if (!qm) return;
      if (qm.getAttribute("data-open") === "true") {
        qm.removeAttribute("data-open");
      } else {
        const r = btnMenu.getBoundingClientRect();
        qm.style.top = `${Math.round(r.bottom + 6)}px`;
        qm.style.right = `${Math.max(8, Math.round(win.innerWidth - r.right))}px`;
        qm.style.left = "auto";
        qm.setAttribute("data-open", "true");
      }
    });

    // Boutons de fenêtre (— □ ×)
    const winControls = el("div", { id: "onde-win-controls" });
    const btnMin = el("button", { id: "onde-win-min", class: "onde-top-btn", title: "Réduire" });
    btnMin.appendChild(icon("minimize", 16));
    btnMin.addEventListener("click", () => { try { win.minimize(); } catch {} });

    const btnMax = el("button", { id: "onde-win-max", class: "onde-top-btn", title: "Agrandir" });
    btnMax.appendChild(icon("maximize", 16));
    btnMax.addEventListener("click", () => {
      try {
        if (win.windowState === win.STATE_MAXIMIZED) win.restore();
        else win.maximize();
      } catch {}
    });

    const btnClose = el("button", { id: "onde-win-close", class: "onde-top-btn", title: "Fermer" });
    btnClose.appendChild(icon("close", 16));
    btnClose.addEventListener("click", (ev) => {
      try {
        if (typeof win.BrowserTryToCloseWindow === "function") win.BrowserTryToCloseWindow(ev);
        else if (win.BrowserCommands?.tryToCloseWindow) win.BrowserCommands.tryToCloseWindow(ev);
        else win.close();
      } catch {
        try { win.close(); } catch {}
      }
    });

    winControls.appendChild(btnMin);
    winControls.appendChild(btnMax);
    winControls.appendChild(btnClose);

    bar.appendChild(leftSlot);
    bar.appendChild(urlShell);
    bar.appendChild(rightSlot);
    bar.appendChild(ovfBtn);
    bar.appendChild(btnMenu);
    bar.appendChild(winControls);

    navBar.insertBefore(bar, navBar.firstChild);
    renderToolbarSlots();
    syncMaximizeIcon();
  }

  // Liste d'onglets temporaires rendue nativement par Onde (zéro bug de hauteur 0 px de sidebar-main)
  let draggedTempTab = null;
  let tabCtxTarget = null;

  function setupOndeTabContextMenu() {
    if (doc.getElementById("onde-tab-ctx-menu")) return;
    const menu = el("div", { id: "onde-tab-ctx-menu", class: "onde-float-menu" });

    const actions = [
      { label: "Épingler l'onglet", run: (t) => { if (win.gBrowser && t) { win.gBrowser.pinTab(t); renderAllTabLists(); } } },
      { label: "Ouvrir en écran partagé", run: (t) => {
        if (t && win.gBrowser) {
          const cfg = win.OndeCustomizer ? win.OndeCustomizer.getConfig() : {};
          applySplitPreset(cfg.defaultSplitPreset || "2-cols", t);
        }
      }},
      { label: "Couper / Rétablir le son", run: (t) => {
        if (t?.toggleMuteAudio) {
          t.toggleMuteAudio();
          renderAllTabLists();
        }
      }},
      { label: "Renommer l'onglet", run: (t) => {
        const row = doc.querySelector(`.onde-temp-tab-row[data-tab-uid="${t.__ondeUid || ""}"]`);
        if (row) startRowTabRename(t, row);
      }},
      { label: "Nouveau dossier avec cet onglet…", run: (t) => openFolderModal(t, "") },
      { label: "Dupliquer l'onglet", run: (t) => {
        if (!win.gBrowser || !t) return;
        const u = t.linkedBrowser?.currentURI?.spec || ONDE_NEWTAB_URL;
        const dup = win.gBrowser.addTrustedTab(u);
        dup.dataset.ondeWorkspace = activeWorkspaceId;
        win.gBrowser.selectedTab = dup;
      }},
      { sep: true },
      { label: "Fermer l'onglet", run: (t) => { if (win.gBrowser && t) { try { win.gBrowser.removeTab(t); } catch {} } } },
    ];

    for (const act of actions) {
      if (act.sep) {
        menu.appendChild(el("div", { class: "onde-qmenu-sep" }));
        continue;
      }
      const b = el("button", { class: "onde-qmenu-item" });
      b.appendChild(el("span", { textContent: act.label }));
      b.addEventListener("click", () => {
        menu.removeAttribute("data-open");
        if (tabCtxTarget) act.run(tabCtxTarget);
      });
      menu.appendChild(b);
    }

    doc.addEventListener("mousedown", (ev) => {
      if (menu.getAttribute("data-open") === "true" && !menu.contains(ev.target)) {
        menu.removeAttribute("data-open");
      }
    });

    root.appendChild(menu);
  }

  function startRowTabRename(tab, rowEl) {
    const labelEl = rowEl?.querySelector(".onde-row-label");
    if (!tab || !labelEl || rowEl.querySelector(".onde-tab-rename-input")) return;
    const orig = tab.dataset.ondeCustomTitle || tab.label || "";
    const input = el("input", { type: "text", class: "onde-tab-rename-input", value: orig });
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
      } else {
        delete tab.dataset.ondeCustomTitle;
        if (tab.linkedBrowser?.contentTitle) tab.setAttribute("label", tab.linkedBrowser.contentTitle);
      }
      renderAllTabLists();
    };

    input.addEventListener("blur", () => finish(true));
    input.addEventListener("keydown", (ev) => {
      ev.stopPropagation();
      if (ev.key === "Enter") { ev.preventDefault(); finish(true); }
      else if (ev.key === "Escape") { ev.preventDefault(); finish(false); }
    });
  }

  let tabUidCounter = 1;
  function getTabUid(tab) {
    if (!tab.__ondeUid) tab.__ondeUid = "t" + (tabUidCounter++);
    return tab.__ondeUid;
  }

  // ========================================================================
  // 8b. Mini Lecteur Média en barre latérale (Titre, Artiste, Notes animées)
  // ========================================================================
  let lastActiveMediaTab = null;
  let dismissedMediaTabUid = "";

  function getTabMediaController(tab) {
    try {
      return tab?.linkedBrowser?.browsingContext?.mediaController || null;
    } catch {
      return null;
    }
  }

  function hookTabMediaController(tab) {
    const ctrl = getTabMediaController(tab);
    if (!ctrl || ctrl.__ondeMediaHooked) return;
    ctrl.__ondeMediaHooked = true;
    const onMediaEvt = () => {
      dismissedMediaTabUid = "";
      refreshMediaBar();
    };
    for (const evName of ["activated", "deactivated", "playbackstatechange", "metadatachange", "supportedkeyschange"]) {
      try { ctrl.addEventListener(evName, onMediaEvt); } catch {}
    }
  }

  function cleanMediaTitleFromTab(rawTitle) {
    return (rawTitle || "")
      .replace(/^\(\d+\)\s*/, "")
      .replace(/\s*[-–•|]\s*(YouTube|YouTube Music|Spotify|SoundCloud|Twitch|Deezer|Netflix|Disney\+|Prime Video)$/i, "")
      .trim();
  }

  function findBestMediaTab() {
    if (!win.gBrowser) return null;
    const tabs = Array.from(win.gBrowser.tabs).filter((t) => t && !t.closing);
    for (const t of tabs) hookTabMediaController(t);

    // 1) Onglet actuellement en train de jouer (MediaController.isPlaying ou soundPlaying)
    for (const t of tabs) {
      const ctrl = getTabMediaController(t);
      if (ctrl?.isPlaying || t.soundPlaying) {
        lastActiveMediaTab = t;
        return { tab: t, ctrl, isPlaying: true };
      }
    }

    // 2) Dernier onglet média actif en pause
    if (lastActiveMediaTab && !lastActiveMediaTab.closing && tabs.includes(lastActiveMediaTab)) {
      const ctrl = getTabMediaController(lastActiveMediaTab);
      if (ctrl?.isActive) {
        return { tab: lastActiveMediaTab, ctrl, isPlaying: !!ctrl.isPlaying };
      }
    }

    // 3) Tout autre onglet ayant une session MediaController active
    for (const t of tabs) {
      const ctrl = getTabMediaController(t);
      if (ctrl?.isActive) {
        lastActiveMediaTab = t;
        return { tab: t, ctrl, isPlaying: !!ctrl.isPlaying };
      }
    }

    return null;
  }

  function extractMediaInfo(tab, ctrl) {
    const url = tab.linkedBrowser?.currentURI?.spec || "";
    let host = "";
    try { host = new URL(url).hostname.replace(/^www\./, ""); } catch {}

    let meta = null;
    try {
      if (ctrl && typeof ctrl.getMetadata === "function") meta = ctrl.getMetadata();
    } catch {}

    const rawTabTitle = tab.dataset.ondeCustomTitle || tab.label || "Lecture en cours";
    const title = (meta?.title && meta.title.trim()) || cleanMediaTitleFromTab(rawTabTitle) || rawTabTitle;
    const artist =
      (meta?.artist && meta.artist.trim()) ||
      (meta?.album && meta.album.trim()) ||
      host ||
      "Média actif";

    let artworkUrl = "";
    try {
      if (Array.isArray(meta?.artwork) && meta.artwork.length > 0) {
        artworkUrl = meta.artwork[0]?.src || "";
      }
    } catch {}

    return {
      title,
      artist,
      url,
      faviconUrl: tab.getAttribute("image") || "",
      artworkUrl,
      isMuted: !!(tab.linkedBrowser?.audioMuted || tab.hasAttribute("muted")),
    };
  }

  function mountMediaBar(shell) {
    if (!shell || doc.getElementById("onde-media-bar")) return;
    const bar = el("div", { id: "onde-media-bar", "data-visible": "false", "data-playing": "false" });

    // Partie haute (masquée en mode compact "contrôles seuls") : Pochette/Favicon + Notes + Titre & Artiste
    const infoRow = el("div", { id: "onde-media-info-row" });

    const coverBox = el("button", {
      id: "onde-media-cover-btn",
      title: "Aller à l'onglet en lecture",
    });
    const notesWrap = el("div", { id: "onde-media-notes", "aria-hidden": "true" });
    for (let i = 1; i <= 3; i++) {
      const n = el("span", { class: `onde-floating-note onde-note-${i}` });
      n.appendChild(icon("musicNote", 11));
      notesWrap.appendChild(n);
    }
    const coverSlot = el("span", { id: "onde-media-cover-slot" });
    coverBox.appendChild(notesWrap);
    coverBox.appendChild(coverSlot);

    const textBox = el("button", {
      id: "onde-media-text-btn",
      title: "Aller à l'onglet en lecture",
    });
    textBox.appendChild(el("span", { id: "onde-media-title", textContent: "" }));
    textBox.appendChild(el("span", { id: "onde-media-artist", textContent: "" }));

    const dismissBtn = el("button", {
      id: "onde-media-dismiss-btn",
      title: "Masquer le lecteur",
    });
    dismissBtn.appendChild(icon("close", 12));

    infoRow.appendChild(coverBox);
    infoRow.appendChild(textBox);
    infoRow.appendChild(dismissBtn);

    // Rangée des contrôles : [Favicon compact]  |◀   ⏸/▶   ▶|   🔊/🔇
    const ctrlRow = el("div", { id: "onde-media-ctrl-row" });

    const compactCoverBtn = el("button", {
      id: "onde-media-compact-cover",
      title: "Aller à l'onglet en lecture",
    });
    const compactNotes = el("div", { class: "onde-compact-notes", "aria-hidden": "true" });
    for (let i = 1; i <= 2; i++) {
      const n = el("span", { class: `onde-floating-note onde-note-${i}` });
      n.appendChild(icon("musicNote", 10));
      compactNotes.appendChild(n);
    }
    const compactIconSlot = el("span", { id: "onde-media-compact-icon" });
    compactCoverBtn.appendChild(compactNotes);
    compactCoverBtn.appendChild(compactIconSlot);

    const prevBtn = el("button", { id: "onde-media-prev", class: "onde-media-cbtn", title: "Piste précédente" });
    prevBtn.appendChild(icon("prevTrack", 15));

    const playBtn = el("button", { id: "onde-media-play", class: "onde-media-cbtn onde-media-play-main", title: "Lecture / Pause" });
    playBtn.appendChild(icon("pause", 16));

    const nextBtn = el("button", { id: "onde-media-next", class: "onde-media-cbtn", title: "Piste suivante" });
    nextBtn.appendChild(icon("nextTrack", 15));

    const muteBtn = el("button", { id: "onde-media-mute", class: "onde-media-cbtn", title: "Couper / Rétablir le son" });
    muteBtn.appendChild(icon("volume", 15));

    ctrlRow.appendChild(compactCoverBtn);
    ctrlRow.appendChild(prevBtn);
    ctrlRow.appendChild(playBtn);
    ctrlRow.appendChild(nextBtn);
    ctrlRow.appendChild(muteBtn);

    bar.appendChild(infoRow);
    bar.appendChild(ctrlRow);

    const focusCurrentMediaTab = () => {
      const found = findBestMediaTab();
      if (!found?.tab || !win.gBrowser) return;
      if (found.tab.dataset.ondeWorkspace && found.tab.dataset.ondeWorkspace !== activeWorkspaceId) {
        switchWorkspace(found.tab.dataset.ondeWorkspace);
      }
      win.gBrowser.selectedTab = found.tab;
    };

    coverBox.addEventListener("click", focusCurrentMediaTab);
    textBox.addEventListener("click", focusCurrentMediaTab);
    compactCoverBtn.addEventListener("click", focusCurrentMediaTab);

    dismissBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const found = findBestMediaTab();
      if (found?.tab) dismissedMediaTabUid = getTabUid(found.tab);
      bar.setAttribute("data-visible", "false");
    });

    prevBtn.addEventListener("click", () => {
      const found = findBestMediaTab();
      if (!found?.ctrl) return;
      try { found.ctrl.prevTrack(); } catch {}
      win.setTimeout(refreshMediaBar, 120);
    });

    playBtn.addEventListener("click", () => {
      const found = findBestMediaTab();
      if (!found) return;
      try {
        if (found.ctrl?.isActive) {
          if (found.isPlaying) found.ctrl.pause();
          else found.ctrl.play();
        } else if (found.tab?.toggleMuteAudio) {
          found.tab.toggleMuteAudio();
        }
      } catch {}
      win.setTimeout(refreshMediaBar, 90);
    });

    nextBtn.addEventListener("click", () => {
      const found = findBestMediaTab();
      if (!found?.ctrl) return;
      try { found.ctrl.nextTrack(); } catch {}
      win.setTimeout(refreshMediaBar, 120);
    });

    muteBtn.addEventListener("click", () => {
      const found = findBestMediaTab();
      if (!found?.tab) return;
      try {
        if (found.tab.toggleMuteAudio) found.tab.toggleMuteAudio();
      } catch {}
      win.setTimeout(() => {
        refreshMediaBar();
        renderAllTabLists();
      }, 60);
    });

    const bottom = doc.getElementById("onde-sidebar-bottom");
    if (bottom && bottom.parentNode === shell) shell.insertBefore(bar, bottom);
    else shell.appendChild(bar);
  }

  let lastMediaRenderKey = "";

  function refreshMediaBar() {
    const bar = doc.getElementById("onde-media-bar");
    if (!bar) return;

    const cfg = win.OndeCustomizer ? win.OndeCustomizer.getConfig() : {};
    if (cfg.mediaBarEnabled === false) {
      bar.setAttribute("data-visible", "false");
      return;
    }

    const found = findBestMediaTab();
    if (!found) {
      bar.setAttribute("data-visible", "false");
      bar.setAttribute("data-playing", "false");
      lastMediaRenderKey = "";
      return;
    }

    const uid = getTabUid(found.tab);
    if (found.isPlaying && dismissedMediaTabUid === uid) {
      dismissedMediaTabUid = "";
    }
    if (!found.isPlaying && (cfg.mediaBarAutoHidePaused || dismissedMediaTabUid === uid)) {
      bar.setAttribute("data-visible", "false");
      bar.setAttribute("data-playing", "false");
      return;
    }

    const info = extractMediaInfo(found.tab, found.ctrl);
    bar.setAttribute("data-visible", "true");
    bar.setAttribute("data-playing", found.isPlaying ? "true" : "false");

    const titleEl = doc.getElementById("onde-media-title");
    const artistEl = doc.getElementById("onde-media-artist");
    if (titleEl) titleEl.textContent = info.title;
    if (artistEl) artistEl.textContent = info.artist;

    const tooltip = `${info.title} — ${info.artist}\nCliquer pour afficher l'onglet`;
    const textBtn = doc.getElementById("onde-media-text-btn");
    const compactCover = doc.getElementById("onde-media-compact-cover");
    if (textBtn) textBtn.title = tooltip;
    if (compactCover) compactCover.title = tooltip;

    const iconKey = `${uid}|${info.url}|${info.faviconUrl}|${info.artworkUrl}`;
    if (iconKey !== lastMediaRenderKey) {
      lastMediaRenderKey = iconKey;
      const coverSlot = doc.getElementById("onde-media-cover-slot");
      const compactSlot = doc.getElementById("onde-media-compact-icon");
      if (coverSlot) {
        coverSlot.textContent = "";
        if (info.artworkUrl && /^https?:/i.test(info.artworkUrl)) {
          const artImg = el("img", { class: "onde-media-art-img", src: info.artworkUrl, alt: "" });
          artImg.addEventListener("error", () => {
            coverSlot.textContent = "";
            coverSlot.appendChild(favNode(info.url, info.faviconUrl));
          }, { once: true });
          coverSlot.appendChild(artImg);
        } else {
          coverSlot.appendChild(favNode(info.url, info.faviconUrl));
        }
      }
      if (compactSlot) {
        compactSlot.textContent = "";
        compactSlot.appendChild(favNode(info.url, info.faviconUrl));
      }
    }

    const playBtn = doc.getElementById("onde-media-play");
    if (playBtn) {
      playBtn.textContent = "";
      playBtn.appendChild(icon(found.isPlaying ? "pause" : "play", 16));
      playBtn.title = found.isPlaying ? "Mettre en pause" : "Reprendre la lecture";
    }

    const muteBtn = doc.getElementById("onde-media-mute");
    if (muteBtn) {
      muteBtn.textContent = "";
      muteBtn.appendChild(icon(info.isMuted ? "volumeMuted" : "volume", 15));
      muteBtn.setAttribute("data-muted", info.isMuted ? "true" : "false");
      muteBtn.title = info.isMuted ? "Rétablir le son de l'onglet" : "Couper le son de l'onglet";
    }
  }

  function renderTempTabsSection() {
    const listEl = doc.getElementById("onde-temp-tabs-list");
    if (!listEl || !win.gBrowser) return;
    listEl.textContent = "";

    const tempTabs = Array.from(win.gBrowser.tabs).filter((t) => {
      if (!t || t.closing || t.pinned) return false;
      if (t.dataset.ondeFolderId && t.getAttribute("onde-folder-hidden") === "true") return false;
      const ws = t.dataset.ondeWorkspace || activeWorkspaceId;
      return ws === activeWorkspaceId;
    });

    for (const tab of tempTabs) {
      const uid = getTabUid(tab);
      const url = tab.linkedBrowser?.currentURI?.spec || "";
      const isSelected = tab === win.gBrowser.selectedTab;
      const isSplit = !!(splitTabs && splitTabs.includes(tab));
      const title = tab.dataset.ondeCustomTitle || tab.label || "Nouvel onglet";
      const ctrl = getTabMediaController(tab);
      const isAudible = !!(tab.soundPlaying || ctrl?.isPlaying);
      const isMuted = !!(tab.linkedBrowser?.audioMuted || tab.hasAttribute("muted"));

      const row = el("div", {
        class: "onde-sidebar-row onde-temp-tab-row",
        role: "tab",
        tabindex: "0",
        draggable: "true",
        "data-tab-uid": uid,
        "data-active": isSelected ? "true" : "false",
        "data-split": isSplit ? "true" : "false",
        title: url ? `${title}\n${url}` : title,
      });

      row.appendChild(favNode(url, tab.getAttribute("image") || ""));
      row.appendChild(el("span", { class: "onde-row-label", textContent: title }));

      if (isAudible || isMuted) {
        const audioBtn = el("button", {
          class: "onde-tab-audio-btn",
          "data-muted": isMuted ? "true" : "false",
          title: isMuted ? "Rétablir le son" : "En lecture — cliquer pour couper le son",
        });
        audioBtn.appendChild(icon(isMuted ? "volumeMuted" : "volume", 13));
        audioBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          try { if (tab.toggleMuteAudio) tab.toggleMuteAudio(); } catch {}
          renderAllTabLists();
        });
        row.appendChild(audioBtn);
      }

      const closeBtn = el("button", {
        class: "onde-tab-x-btn",
        title: "Fermer l'onglet",
      });
      closeBtn.appendChild(icon("close", 12));
      closeBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        try { win.gBrowser.removeTab(tab); } catch {}
      });
      row.appendChild(closeBtn);

      row.addEventListener("click", () => {
        if (win.gBrowser.selectedTab !== tab) win.gBrowser.selectedTab = tab;
      });
      row.addEventListener("auxclick", (ev) => {
        if (ev.button === 1) {
          ev.preventDefault();
          try { win.gBrowser.removeTab(tab); } catch {}
        }
      });
      row.addEventListener("dblclick", (ev) => {
        if (ev.target.closest(".onde-tab-x-btn") || ev.target.closest(".onde-tab-audio-btn")) return;
        ev.preventDefault();
        ev.stopPropagation();
        startRowTabRename(tab, row);
      });
      row.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        setupOndeTabContextMenu();
        tabCtxTarget = tab;
        const m = doc.getElementById("onde-tab-ctx-menu");
        if (!m) return;
        m.style.top = `${Math.min(win.innerHeight - 230, ev.clientY)}px`;
        m.style.left = `${Math.min(win.innerWidth - 220, ev.clientX)}px`;
        m.setAttribute("data-open", "true");
      });

      // Réorganisation par glisser-déposer
      row.addEventListener("dragstart", () => { draggedTempTab = tab; });
      row.addEventListener("dragover", (ev) => { if (draggedTempTab && draggedTempTab !== tab) ev.preventDefault(); });
      row.addEventListener("drop", (ev) => {
        if (!draggedTempTab || draggedTempTab === tab) return;
        ev.preventDefault();
        try {
          win.gBrowser.moveTabTo(draggedTempTab, tab._tPos);
        } catch {}
        draggedTempTab = null;
        renderTempTabsSection();
      });

      listEl.appendChild(row);
    }
  }

  let renderTabsQueued = false;
  function renderAllTabLists() {
    if (renderTabsQueued) return;
    renderTabsQueued = true;
    win.requestAnimationFrame(() => {
      renderTabsQueued = false;
      renderPinnedSection();
      renderFoldersSection();
      renderTempTabsSection();
      refreshMediaBar();
      if (splitTabs) renderSplitHud();
    });
  }

  function hideNativeSidebarContainers() {
    try {
      const sidebarBox = doc.getElementById("sidebar-box");
      if (sidebarBox && !sidebarBox.hidden) {
        if (win.SidebarController?.hide) win.SidebarController.hide();
        sidebarBox.hidden = true;
      }
    } catch {}
  }

  function mountZenSidebar() {
    const browserBox = doc.getElementById("browser");
    if (!browserBox) return;

    mountTopBar();

    let shell = doc.getElementById("onde-sidebar-shell");
    if (!shell) {
      shell = el("div", { id: "onde-sidebar-shell" });
      browserBox.insertBefore(shell, browserBox.firstChild);
    }

    if (!doc.getElementById("onde-tabs-view")) {
      const tabsView = el("div", { id: "onde-tabs-view" });

      // 1. Épinglés
      const pinnedSec = el("div", { id: "onde-pinned-section", "data-empty": "true" });
      // 2. Dossiers et sous-dossiers
      const foldersSec = el("div", { id: "onde-folders-section", "data-empty": "true" });
      // 3. Séparateur « Effacer »
      const divider = el("div", { id: "onde-clear-divider" });
      divider.appendChild(el("span", { class: "onde-divider-line" }));
      const clearBtn = el("button", {
        id: "onde-clear-btn",
        title: "Fermer les onglets temporaires de cet espace",
        textContent: "Effacer",
      });
      clearBtn.addEventListener("click", clearWorkspaceTabs);
      divider.appendChild(clearBtn);

      // 4. Liste des onglets temporaires Onde + ligne "+ Nouvel onglet" JUSTE SOUS LE DERNIER ONGLET
      const tempScroll = el("div", { id: "onde-temp-tabs-scroll" });
      const tempList = el("div", { id: "onde-temp-tabs-list" });
      tempScroll.appendChild(tempList);

      const inlineNewTabBtn = el("button", {
        id: "onde-inline-newtab-btn",
        class: "onde-sidebar-row",
        title: "Nouvel onglet (Ctrl+T)",
      });
      inlineNewTabBtn.appendChild(icon("plus", 16));
      inlineNewTabBtn.appendChild(el("span", { class: "onde-row-label", textContent: "Nouvel onglet" }));
      inlineNewTabBtn.addEventListener("click", openOndeNewTab);
      tempScroll.appendChild(inlineNewTabBtn);

      tabsView.appendChild(pinnedSec);
      tabsView.appendChild(foldersSec);
      tabsView.appendChild(divider);
      tabsView.appendChild(tempScroll);
      shell.appendChild(tabsView);
    }

    // 5. En bas : Bibliothèque, icônes des espaces, "+"
    if (!doc.getElementById("onde-sidebar-bottom")) {
      const bottom = el("div", { id: "onde-sidebar-bottom" });

      const libBtn = el("button", {
        id: "onde-btn-lib-footer",
        class: "onde-ws-add-btn",
        title: "Bibliothèque & Historique (Ctrl+H)",
      });
      libBtn.appendChild(icon("library", 16));
      libBtn.addEventListener("click", () => openOndeLibrary("history"));

      const dock = el("div", { id: "onde-ws-dock" });

      const addWsBtn = el("button", {
        id: "onde-ws-add-right",
        class: "onde-ws-add-btn",
        title: "Nouvel espace de travail",
      });
      addWsBtn.appendChild(icon("plus", 16));
      addWsBtn.addEventListener("click", openWorkspaceModal);

      bottom.appendChild(libBtn);
      bottom.appendChild(dock);
      bottom.appendChild(addWsBtn);
      shell.appendChild(bottom);
    }

    // 5b. Mini Lecteur Média (entre la liste d'onglets et le dock des espaces, ou en haut selon réglage)
    mountMediaBar(shell);
    if (!win.__ondeMediaInterval) {
      win.__ondeMediaInterval = win.setInterval(() => {
        if (!doc.hidden) refreshMediaBar();
      }, 1500);
    }

    hideNativeSidebarContainers();
    setupQuickMenu();
    setupOndeTabContextMenu();
    setupSitePopover();
    setupWorkspaceModal();
    setupFolderModal();
    shortenUrlbarPlaceholder();
    renderAllTabLists();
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
      openFolderModal(targetTab, "");
    });

    ctx.appendChild(sep);
    ctx.appendChild(mkFolderItem);
  }

  // ========================================================================
  // 9. PALETTE Ctrl+T et Ctrl+L (~750 px centrée, 5 suggestions avec vrais favicons)
  // ========================================================================
  let paletteItems = [];
  let paletteIndex = 0;
  let paletteMode = "newtab"; // "newtab" (Ctrl+T) | "current" (Ctrl+L)

  const SEARCH_ENGINES = {
    google: "https://www.google.com/search?q=",
    ddg: "https://duckduckgo.com/?q=",
    qwant: "https://www.qwant.com/?q=",
    wiki: "https://fr.wikipedia.org/w/index.php?search=",
    yt: "https://www.youtube.com/results?search_query=",
  };

  function isLikelyUrl(q) {
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(q)) return true;
    if (/^(about|chrome):/i.test(q)) return true;
    return !/\s/.test(q) && /\.[a-z]{2,}(\/|$)/i.test(q);
  }

  function queryHistoryForPalette(filter, limit = 8) {
    const out = [];
    try {
      const historySvc = Cc["@mozilla.org/browser/nav-history-service;1"].getService(Ci.nsINavHistoryService);
      const q = historySvc.getNewQuery();
      if (filter) q.searchTerms = filter;
      const opts = historySvc.getNewQueryOptions();
      opts.sortingMode = opts.SORT_BY_FRECENCY_DESCENDING;
      opts.maxResults = limit;
      const res = historySvc.executeQuery(q, opts);
      const rootNode = res.root;
      rootNode.containerOpen = true;
      for (let i = 0; i < rootNode.childCount; i++) {
        const n = rootNode.getChild(i);
        if (!n.uri || n.uri.startsWith("about:") || n.uri.startsWith("moz-extension:")) continue;
        out.push({ title: n.title || n.uri, url: n.uri });
      }
      rootNode.containerOpen = false;
    } catch {}
    return out;
  }

  function collectPinnedSitesForPalette() {
    const sites = [];
    const seen = new Set();

    // 1) Onglets épinglés dans le navigateur
    if (win.gBrowser) {
      for (const tab of win.gBrowser.tabs) {
        if (!tab || tab.closing || !tab.pinned) continue;
        const url = tab.linkedBrowser?.currentURI?.spec || "";
        if (!url || url === "about:blank" || seen.has(url)) continue;
        seen.add(url);
        const title = tab.dataset.ondeCustomTitle || tab.label || url.replace(/^https?:\/\/(www\.)?/, "");
        sites.push({
          title,
          url,
          iconUrl: tab.getAttribute("image") || "",
          tabRef: tab,
          isPinnedTab: true,
        });
      }
    }

    // 2) Raccourcis épinglés de la page d'accueil (onde.homeShortcuts)
    try {
      const raw = getStrPref("onde.homeShortcuts", "");
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          for (const it of arr) {
            if (!it?.url || seen.has(it.url)) continue;
            seen.add(it.url);
            let existingTab = null;
            if (win.gBrowser) {
              existingTab = Array.from(win.gBrowser.tabs).find(
                (t) => !t.closing && (t.linkedBrowser?.currentURI?.spec || "") === it.url
              ) || null;
            }
            sites.push({
              title: it.label || it.title || it.url.replace(/^https?:\/\/(www\.)?/, ""),
              url: it.url,
              iconUrl: "",
              tabRef: existingTab,
              isPinnedTab: !!existingTab?.pinned,
            });
          }
        }
      }
    } catch {}

    return sites;
  }

  function evalQuickMath(expr) {
    const s = (expr || "").trim().replace(/,/g, ".");
    if (!s || s.length > 64) return null;
    if (!/[+\-*/%]/.test(s) || !/\d/.test(s)) return null;
    if (!/^[0-9+\-*/().%\s]+$/.test(s)) return null;
    if (/^[0-9.]+$/.test(s)) return null;
    try {
      const val = Function(`"use strict"; return (${s});`)();
      if (typeof val === "number" && Number.isFinite(val)) {
        return Number(val.toFixed(8)).toString();
      }
    } catch {}
    return null;
  }

  function isCurrentTabBlankOrNewTab() {
    const cur = win.gBrowser?.selectedTab;
    if (!cur || cur.pinned) return false;
    const spec = cur.linkedBrowser?.currentURI?.spec || "";
    return !spec || spec === "about:blank" || spec.startsWith(ONDE_NEWTAB_URL);
  }

  function navigateFromPalette(url, forceNewTab = false) {
    if (!win.gBrowser || !url) return;

    // Si un onglet épinglé correspond déjà à cette adresse exacte et qu'on ne force pas un nouvel onglet, on y bascule directement
    if (!forceNewTab) {
      const matchingPinned = Array.from(win.gBrowser.tabs).find(
        (t) => !t.closing && t.pinned && (t.linkedBrowser?.currentURI?.spec || "") === url
      );
      if (matchingPinned) {
        if (matchingPinned.dataset.ondeWorkspace && matchingPinned.dataset.ondeWorkspace !== activeWorkspaceId) {
          switchWorkspace(matchingPinned.dataset.ondeWorkspace);
        }
        win.gBrowser.selectedTab = matchingPinned;
        return;
      }
    }

    const cfg = win.OndeCustomizer ? win.OndeCustomizer.getConfig() : {};
    const openPref = cfg.paletteOpenMode || "smart";

    let shouldOpenNewTab = forceNewTab;
    if (!forceNewTab) {
      if (openPref === "current" || paletteMode === "quick" || paletteMode === "current") {
        shouldOpenNewTab = false;
      } else if (paletteMode === "newtab") {
        // En mode "smart", si l'onglet actif est déjà une page Nouvel onglet vide, on la réutilise au lieu d'empiler un onglet
        shouldOpenNewTab = openPref === "newtab" ? true : !isCurrentTabBlankOrNewTab();
      }
    }

    if (shouldOpenNewTab) {
      const t = win.gBrowser.addTrustedTab(url);
      t.dataset.ondeWorkspace = activeWorkspaceId;
      win.gBrowser.selectedTab = t;
    } else {
      try {
        win.gBrowser.selectedBrowser.loadURI(Services.io.newURI(url), {
          triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
        });
      } catch {
        const t = win.gBrowser.addTrustedTab(url);
        t.dataset.ondeWorkspace = activeWorkspaceId;
        win.gBrowser.selectedTab = t;
      }
    }
  }

  function buildPaletteItems(query) {
    const raw = (query || "").trim();
    const q = raw.toLowerCase();
    const items = [];
    const seenUrls = new Set();

    const cfg = win.OndeCustomizer ? win.OndeCustomizer.getConfig() : {};
    const engineBase = SEARCH_ENGINES[cfg.defaultEngine] || SEARCH_ENGINES.google;

    // 0) Calcul rapide instantané sans ouvrir aucun onglet
    const mathAns = evalQuickMath(raw);
    if (mathAns !== null) {
      items.push({
        title: `= ${mathAns}`,
        url: "Entrée pour copier le résultat",
        badge: "Calcul rapide",
        rawUrl: ONDE_NEWTAB_URL,
        iconUrl: "",
        run: () => {
          try {
            Cc["@mozilla.org/widget/clipboardhelper;1"]
              .getService(Ci.nsIClipboardHelper)
              .copyString(mathAns);
          } catch {}
        },
      });
    }

    // 1) Sites épinglés correspondants (prioritaires dès qu'on tape, basculent sans nouvel onglet)
    const pinnedSites = collectPinnedSitesForPalette();
    if (q) {
      for (const ps of pinnedSites) {
        if (items.length >= 5) break;
        if (ps.title.toLowerCase().includes(q) || ps.url.toLowerCase().includes(q)) {
          seenUrls.add(ps.url);
          items.push({
            title: ps.title,
            url: ps.url.replace(/^https?:\/\/(www\.)?/, ""),
            badge: "Épinglé",
            rawUrl: ps.url,
            iconUrl: ps.iconUrl,
            run: (forceNew) => {
              if (ps.tabRef && !ps.tabRef.closing && !forceNew) {
                if (ps.tabRef.dataset.ondeWorkspace && ps.tabRef.dataset.ondeWorkspace !== activeWorkspaceId) {
                  switchWorkspace(ps.tabRef.dataset.ondeWorkspace);
                }
                win.gBrowser.selectedTab = ps.tabRef;
              } else {
                navigateFromPalette(ps.url, forceNew);
              }
            },
          });
        }
      }
    }

    // 2) Action directe de saisie (URL ou recherche Web)
    if (raw) {
      if (isLikelyUrl(raw)) {
        const targetUrl = /^[a-zA-Z][a-zA-Z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
        if (!seenUrls.has(targetUrl)) {
          seenUrls.add(targetUrl);
          items.push({
            title: `Ouvrir ${raw}`,
            url: targetUrl,
            iconUrl: "",
            run: (forceNew) => navigateFromPalette(targetUrl, forceNew),
          });
        }
      } else {
        const searchUrl = engineBase + encodeURIComponent(raw);
        const engDomain = (cfg.defaultEngine === "ddg" && "duckduckgo.com")
          || (cfg.defaultEngine === "qwant" && "qwant.com")
          || (cfg.defaultEngine === "wiki" && "fr.wikipedia.org")
          || "google.com";
        items.push({
          title: `Rechercher « ${raw} »`,
          url: engDomain,
          rawUrl: `https://${engDomain}`,
          iconUrl: "",
          run: (forceNew) => navigateFromPalette(searchUrl, forceNew),
        });
      }
    }

    // 3) Onglets déjà ouverts (bascule immédiate sans dupliquer l'onglet)
    if (win.gBrowser) {
      for (const tab of win.gBrowser.tabs) {
        if (items.length >= 5) break;
        const url = tab.linkedBrowser?.currentURI?.spec || "";
        if (!url || url === "about:blank" || seenUrls.has(url)) continue;
        const title = tab.dataset.ondeCustomTitle || tab.label || url;
        if (!q || title.toLowerCase().includes(q) || url.toLowerCase().includes(q)) {
          seenUrls.add(url);
          items.push({
            title,
            url: url.replace(/^https?:\/\/(www\.)?/, ""),
            badge: tab.pinned ? "Épinglé" : "Ouvert",
            rawUrl: url,
            iconUrl: tab.getAttribute("image") || "",
            run: (forceNew) => {
              if (forceNew) {
                navigateFromPalette(url, true);
                return;
              }
              if (tab.dataset.ondeWorkspace && tab.dataset.ondeWorkspace !== activeWorkspaceId) {
                switchWorkspace(tab.dataset.ondeWorkspace);
              }
              win.gBrowser.selectedTab = tab;
            },
          });
        }
      }
    }

    // 4) Historique réel Gecko avec vrais favicons
    if (items.length < 5) {
      for (const h of queryHistoryForPalette(raw, 10)) {
        if (items.length >= 5) break;
        if (seenUrls.has(h.url)) continue;
        seenUrls.add(h.url);
        items.push({
          title: h.title,
          url: h.url.replace(/^https?:\/\/(www\.)?/, ""),
          rawUrl: h.url,
          iconUrl: "",
          run: (forceNew) => navigateFromPalette(h.url, forceNew),
        });
      }
    }

    // 5) Suggestions de secours & commandes rapides
    const fallbacks = [
      { title: "Écran partagé — Choisir une disposition (2, 3, 4)", url: "onde://écran-partagé", badge: "Action", rawUrl: ONDE_NEWTAB_URL, customRun: () => openSplitPresetPopover() },
      { title: "Page d'accueil Onde", url: "onde://accueil", rawUrl: ONDE_NEWTAB_URL },
      { title: "Bibliothèque & Historique", url: "onde://bibliothèque", rawUrl: `${ONDE_LIBRARY_URL}#history` },
      { title: "Espaces de travail en colonnes", url: "onde://espaces", rawUrl: `${ONDE_LIBRARY_URL}#spaces` },
      { title: "Paramètres d'Onde", url: "onde://paramètres", rawUrl: ONDE_SETTINGS_URL },
    ];
    for (const fb of fallbacks) {
      if (items.length >= 5) break;
      if (!fb.customRun && seenUrls.has(fb.rawUrl)) continue;
      if (!q || fb.title.toLowerCase().includes(q) || fb.url.toLowerCase().includes(q)) {
        if (!fb.customRun) seenUrls.add(fb.rawUrl);
        items.push({
          title: fb.title,
          url: fb.url,
          badge: fb.badge || "",
          rawUrl: fb.rawUrl,
          iconUrl: "",
          run: fb.customRun || ((forceNew) => navigateFromPalette(fb.rawUrl, forceNew)),
        });
      }
    }

    return items.slice(0, 5);
  }

  function renderPalettePinnedStrip(query = "") {
    const strip = doc.getElementById("onde-palette-pinned");
    if (!strip) return;
    strip.textContent = "";

    const cfg = win.OndeCustomizer ? win.OndeCustomizer.getConfig() : {};
    if (cfg.paletteShowPinned === false) {
      strip.setAttribute("data-empty", "true");
      return;
    }

    const q = (query || "").trim().toLowerCase();
    const allPinned = collectPinnedSitesForPalette();
    const filtered = q
      ? allPinned.filter((p) => p.title.toLowerCase().includes(q) || p.url.toLowerCase().includes(q))
      : allPinned;

    if (filtered.length === 0) {
      strip.setAttribute("data-empty", "true");
      return;
    }

    strip.setAttribute("data-empty", "false");
    strip.appendChild(el("span", { class: "onde-palette-pin-hdr", textContent: "Épinglés" }));

    for (const site of filtered.slice(0, 8)) {
      const chip = el("button", {
        class: "onde-palette-pin-chip",
        title: `${site.title}\n${site.url} (Clic : ouvrir ici · Clic milieu : nouvel onglet)`,
      });
      chip.appendChild(favNode(site.url, site.iconUrl || ""));
      const shortTitle = site.title.length > 18 ? `${site.title.slice(0, 17)}…` : site.title;
      chip.appendChild(el("span", { textContent: shortTitle }));
      chip.addEventListener("click", (ev) => {
        closePalette();
        const forceNew = ev.ctrlKey || ev.metaKey || ev.altKey;
        if (site.tabRef && !site.tabRef.closing && !forceNew) {
          if (site.tabRef.dataset.ondeWorkspace && site.tabRef.dataset.ondeWorkspace !== activeWorkspaceId) {
            switchWorkspace(site.tabRef.dataset.ondeWorkspace);
          }
          win.gBrowser.selectedTab = site.tabRef;
        } else {
          navigateFromPalette(site.url, forceNew);
        }
      });
      chip.addEventListener("auxclick", (ev) => {
        if (ev.button === 1) {
          ev.preventDefault();
          closePalette();
          navigateFromPalette(site.url, true);
        }
      });
      strip.appendChild(chip);
    }
  }

  function syncPaletteModePill() {
    const modeBtn = doc.getElementById("onde-palette-mode-btn");
    const input = doc.getElementById("onde-palette-input");
    if (!modeBtn) return;
    const isNew = paletteMode === "newtab";
    modeBtn.setAttribute("data-newtab", isNew ? "true" : "false");
    modeBtn.textContent = isNew ? "+ Nouvel onglet" : "Onglet actuel";
    modeBtn.title = isNew
      ? "Ouvre dans un nouvel onglet (cliquer pour rester dans l'onglet actuel)"
      : "Ouvre rapidement dans l'onglet actuel sans créer d'onglet (cliquer pour nouvel onglet)";
    if (input) {
      input.setAttribute(
        "placeholder",
        isNew
          ? "Nouvel onglet — Rechercher ou saisir une adresse…"
          : "Recherche rapide — Onglet actuel, sites épinglés ou calcul…"
      );
    }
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
      row.appendChild(favNode(item.rawUrl || `https://${item.url}`, item.iconUrl || ""));
      row.appendChild(el("span", { class: "onde-palette-title", textContent: item.title }));
      if (item.badge) {
        row.appendChild(el("span", { class: "onde-palette-badge", textContent: item.badge }));
      }
      row.appendChild(el("span", { class: "onde-palette-url", textContent: item.url }));
      row.addEventListener("click", (ev) => {
        const forceNew = ev.ctrlKey || ev.metaKey || ev.altKey;
        closePalette();
        item.run(forceNew);
      });
      row.addEventListener("auxclick", (ev) => {
        if (ev.button === 1) {
          ev.preventDefault();
          closePalette();
          item.run(true);
        }
      });
      list.appendChild(row);
    });
  }

  function closePalette() {
    const bd = doc.getElementById("onde-palette-backdrop");
    if (bd) bd.removeAttribute("data-open");
  }

  function openPalette(mode = "quick") {
    const cfg = win.OndeCustomizer ? win.OndeCustomizer.getConfig() : {};
    if (cfg.paletteOpenMode === "current" && mode === "newtab") {
      paletteMode = "quick";
    } else {
      paletteMode = mode;
    }

    const bd = doc.getElementById("onde-palette-backdrop");
    const input = doc.getElementById("onde-palette-input");
    if (!bd || !input) return;

    bd.setAttribute("data-open", "true");
    const curSpec = win.gBrowser?.selectedBrowser?.currentURI?.spec || "";
    if (mode === "current" && curSpec && !curSpec.startsWith("chrome://onde/content/") && curSpec !== "about:blank") {
      input.value = curSpec;
    } else {
      input.value = "";
    }

    syncPaletteModePill();
    paletteIndex = 0;
    const effectiveQuery = mode === "current" ? "" : input.value;
    renderPalettePinnedStrip(effectiveQuery);
    paletteItems = buildPaletteItems(effectiveQuery);
    renderPaletteList();
    input.focus();
    input.select();
  }

  function setupPalette() {
    if (doc.getElementById("onde-palette-backdrop")) return;
    const bd = el("div", { id: "onde-palette-backdrop" });
    const box = el("div", { id: "onde-palette" });
    const topRow = el("div", { class: "onde-palette-top" });
    topRow.appendChild(icon("search", 16));
    const input = el("input", {
      id: "onde-palette-input",
      type: "text",
      placeholder: "Recherche rapide — Onglet actuel, sites épinglés ou calcul…",
    });
    const modeBtn = el("button", {
      id: "onde-palette-mode-btn",
      type: "button",
      textContent: "Onglet actuel",
    });
    modeBtn.addEventListener("click", () => {
      paletteMode = paletteMode === "newtab" ? "quick" : "newtab";
      syncPaletteModePill();
      input.focus();
    });
    topRow.appendChild(input);
    topRow.appendChild(modeBtn);

    // Rangée des sites épinglés directement sous le champ de recherche
    const pinnedStrip = el("div", { id: "onde-palette-pinned", "data-empty": "true" });
    const list = el("div", { id: "onde-palette-list" });

    bd.addEventListener("click", (ev) => { if (ev.target === bd) closePalette(); });
    input.addEventListener("input", () => {
      paletteIndex = 0;
      renderPalettePinnedStrip(input.value);
      paletteItems = buildPaletteItems(input.value);
      renderPaletteList();
    });
    input.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        closePalette();
      } else if (ev.key === "Tab" && !ev.shiftKey && ev.altKey) {
        ev.preventDefault();
        paletteMode = paletteMode === "newtab" ? "quick" : "newtab";
        syncPaletteModePill();
      } else if (ev.key === "ArrowDown" && paletteItems.length) {
        ev.preventDefault();
        paletteIndex = (paletteIndex + 1) % paletteItems.length;
        renderPaletteList();
      } else if (ev.key === "ArrowUp" && paletteItems.length) {
        ev.preventDefault();
        paletteIndex = (paletteIndex - 1 + paletteItems.length) % paletteItems.length;
        renderPaletteList();
      } else if (ev.key === "Enter") {
        ev.preventDefault();
        const raw = input.value.trim();
        const selected = paletteItems[paletteIndex];
        const forceNew = ev.altKey || ev.ctrlKey || ev.metaKey;
        closePalette();
        if (!raw && paletteMode === "newtab" && paletteIndex === 0 && !isCurrentTabBlankOrNewTab()) {
          openOndeNewTab();
        } else if (selected) {
          selected.run(forceNew);
        }
      }
    });

    box.appendChild(topRow);
    box.appendChild(pinnedStrip);
    box.appendChild(list);
    bd.appendChild(box);
    root.appendChild(bd);
  }

  // ========================================================================
  // 10. Événements onglets, renommage double-clic, MRU & raccourcis configurables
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
    const input = el("input", { type: "text", class: "onde-tab-rename-input", value: orig });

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
        if (tab.linkedBrowser?.contentTitle) tab.setAttribute("label", tab.linkedBrowser.contentTitle);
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

  function matchesShortcut(ev, comboStr) {
    if (!comboStr) return false;
    const parts = comboStr.toLowerCase().split("+").map((s) => s.trim());
    const needCtrl = parts.includes("ctrl");
    const needAlt = parts.includes("alt");
    const needShift = parts.includes("shift");
    const mainKey = parts.find((p) => p !== "ctrl" && p !== "alt" && p !== "shift") || "";
    return (
      !!ev.ctrlKey === needCtrl &&
      !!ev.altKey === needAlt &&
      !!ev.shiftKey === needShift &&
      (ev.key || "").toLowerCase() === mainKey
    );
  }

  function bindEvents() {
    win.addEventListener("sizemodechange", syncMaximizeIcon);

    // Optionnel : clic sur la barre d'adresse ouvre la palette de recherche rapide Onde
    const urlInput = doc.getElementById("urlbar-input") || doc.querySelector("#urlbar input");
    if (urlInput && !urlInput.__ondePaletteClickHooked) {
      urlInput.__ondePaletteClickHooked = true;
      urlInput.addEventListener("mousedown", (ev) => {
        const cfg = win.OndeCustomizer ? win.OndeCustomizer.getConfig() : {};
        if (cfg.urlbarOpensPalette && ev.button === 0) {
          ev.preventDefault();
          ev.stopPropagation();
          openPalette("current");
        }
      });
    }

    if (win.gBrowser && win.gBrowser.tabContainer) {
      if (win.gBrowser.selectedTab) {
        recordTabFocus(win.gBrowser.selectedTab);
        redirectAboutNewTab(win.gBrowser.selectedTab);
      }

      if (win.gBrowser.addTabsProgressListener) {
        win.gBrowser.addTabsProgressListener({
          onLocationChange() {
            syncNavButtons();
            renderAllTabLists();
          },
        });
      }

      win.gBrowser.tabContainer.addEventListener("TabOpen", (ev) => {
        const tab = ev.target;
        if (tab && !tab.dataset.ondeWorkspace) tab.dataset.ondeWorkspace = activeWorkspaceId;
        renderAllTabLists();
        win.setTimeout(() => {
          redirectAboutNewTab(tab);
          syncNavButtons();
          renderAllTabLists();
        }, 40);
      });

      win.gBrowser.tabContainer.addEventListener("TabSelect", () => {
        recordTabFocus(win.gBrowser.selectedTab);
        syncNavButtons();
        syncSplitActiveBorder();
        renderAllTabLists();
      });

      win.gBrowser.tabContainer.addEventListener("TabPinned", () => renderAllTabLists());
      win.gBrowser.tabContainer.addEventListener("TabUnpinned", () => renderAllTabLists());
      win.gBrowser.tabContainer.addEventListener("TabMove", () => renderAllTabLists());

      win.gBrowser.tabContainer.addEventListener("TabClose", (ev) => {
        const closed = ev.target;
        const idx = tabMruStack.indexOf(closed);
        if (idx !== -1) tabMruStack.splice(idx, 1);
        if (splitTabs && splitTabs.includes(closed)) {
          const remaining = splitTabs.filter((t) => t !== closed && !t.closing);
          if (remaining.length >= 2) {
            splitTabs = remaining;
            if (remaining.length === 2) applySplitPreset(splitPresetId === "2-rows" ? "2-rows" : "2-cols");
            else if (remaining.length === 3) applySplitPreset("3-main-left");
          } else {
            clearSplitScreen();
          }
        }

        win.setTimeout(() => renderAllTabLists(), 20);

        if (closed === win.gBrowser.selectedTab) {
          for (let i = tabMruStack.length - 1; i >= 0; i--) {
            const candidate = tabMruStack[i];
            if (candidate && candidate !== closed && !candidate.closing && candidate.parentNode && candidate.getAttribute("onde-ws-hidden") !== "true") {
              win.setTimeout(() => {
                if (candidate.parentNode && !candidate.closing) win.gBrowser.selectedTab = candidate;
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
        renderAllTabLists();
      });
    }

    win.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        const pal = doc.getElementById("onde-palette-backdrop");
        if (pal && pal.getAttribute("data-open") === "true") {
          ev.preventDefault();
          closePalette();
          return;
        }
        const spop = doc.getElementById("onde-split-popover");
        if (spop && spop.getAttribute("data-open") === "true") {
          ev.preventDefault();
          spop.removeAttribute("data-open");
          return;
        }
        if (isCustomizingToolbar) {
          ev.preventDefault();
          toggleToolbarCustomizer(false);
          return;
        }
        if (win.OndeHistoryGraph?.isOpen()) {
          ev.preventDefault();
          win.OndeHistoryGraph.close();
          return;
        }
      }

      // Alt+1..9 : changement rapide d'espace
      if (ev.altKey && !ev.ctrlKey && !ev.shiftKey && ev.key >= "1" && ev.key <= "9") {
        const idx = parseInt(ev.key, 10) - 1;
        if (workspaces[idx]) {
          ev.preventDefault();
          switchWorkspace(workspaces[idx].id);
          return;
        }
      }

      const sc = win.OndeCustomizer ? win.OndeCustomizer.getShortcuts() : {
        paletteQuick: "Ctrl+K",
        paletteNewTab: "Ctrl+T",
        paletteAddress: "Ctrl+L",
        library: "Ctrl+H",
        graph: "Ctrl+Shift+H",
        compact: "Ctrl+Alt+C",
        split: "Ctrl+Alt+S",
        toolbarCustomize: "Ctrl+Alt+T",
      };

      if (matchesShortcut(ev, sc.paletteQuick || "Ctrl+K")) {
        ev.preventDefault();
        ev.stopPropagation();
        openPalette("quick");
        return;
      }
      if (matchesShortcut(ev, sc.paletteNewTab)) {
        ev.preventDefault();
        ev.stopPropagation();
        openPalette("newtab");
        return;
      }
      if (matchesShortcut(ev, sc.paletteAddress)) {
        ev.preventDefault();
        ev.stopPropagation();
        openPalette("current");
        return;
      }
      if (matchesShortcut(ev, sc.library)) {
        ev.preventDefault();
        ev.stopPropagation();
        openOndeLibrary("history");
        return;
      }
      if (matchesShortcut(ev, sc.graph)) {
        ev.preventDefault();
        ev.stopPropagation();
        if (win.OndeHistoryGraph) {
          if (win.OndeHistoryGraph.isOpen()) win.OndeHistoryGraph.close();
          else win.OndeHistoryGraph.open();
        }
        return;
      }
      if (matchesShortcut(ev, sc.compact)) {
        ev.preventDefault();
        applyCompactMode(!compactMode);
        return;
      }
      if (matchesShortcut(ev, sc.split)) {
        ev.preventDefault();
        toggleSplitScreen();
        return;
      }
      if (matchesShortcut(ev, sc.toolbarCustomize)) {
        ev.preventDefault();
        toggleToolbarCustomizer();
      }
    }, true);
  }

  // API complète exposée aux pages internes (library.html, settings.html, welcome.html)
  win.OndeUI = {
    getWorkspaces: () => workspaces.map((w) => Object.assign({}, w)),
    setWorkspaces: (list) => {
      if (!Array.isArray(list) || list.length === 0) return;
      workspaces = list;
      saveWorkspaces(workspaces);
      if (!workspaces.some((w) => w.id === activeWorkspaceId)) activeWorkspaceId = workspaces[0].id;
      applyWorkspaceFilter(false);
    },
    getActiveWorkspace,
    getActiveWorkspaceId: () => activeWorkspaceId,
    switchWorkspace,
    updateActiveWorkspace,
    updateWorkspaceById,
    createWorkspace,
    deleteWorkspace,
    reapplyWorkspaceHue,
    getTabsForWorkspace: (wsId) => {
      if (!win.gBrowser) return [];
      return Array.from(win.gBrowser.tabs)
        .filter((t) => !t.closing && (t.dataset.ondeWorkspace || activeWorkspaceId) === wsId)
        .map((t, idx) => ({
          index: idx,
          tabRef: t,
          title: t.dataset.ondeCustomTitle || t.label || "Onglet",
          url: t.linkedBrowser?.currentURI?.spec || "",
          iconUrl: t.getAttribute("image") || "",
          selected: t === win.gBrowser.selectedTab,
          pinned: !!t.pinned,
          soundPlaying: !!t.soundPlaying,
        }));
    },
    moveTabToWorkspace: (tabRef, targetWsId) => {
      if (!tabRef || !workspaces.some((w) => w.id === targetWsId)) return;
      tabRef.dataset.ondeWorkspace = targetWsId;
      applyWorkspaceFilter(true);
    },
    focusTab: (tabRef) => {
      if (!tabRef || !win.gBrowser) return;
      if (tabRef.dataset.ondeWorkspace && tabRef.dataset.ondeWorkspace !== activeWorkspaceId) {
        switchWorkspace(tabRef.dataset.ondeWorkspace);
      }
      win.gBrowser.selectedTab = tabRef;
    },
    closeTab: (tabRef) => {
      if (!tabRef || !win.gBrowser) return;
      try { win.gBrowser.removeTab(tabRef); } catch {}
    },
    getCompactMode: () => compactMode,
    setCompactMode: applyCompactMode,
    openLibrary: openOndeLibrary,
    openSettings: openOndeSettings,
    openWelcome: () => openOrFocusSpecialTab(ONDE_WELCOME_URL),
    openPalette,
    toggleToolbarCustomizer,
    refreshMediaBar,
    openSplitPresetPopover,
    applySplitPreset,
    clearSplitScreen,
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
      doc.getElementById("onde-temp-tabs-list") &&
      doc.getElementById("onde-inline-newtab-btn") &&
      doc.getElementById("onde-site-menu-btn") &&
      doc.getElementById("onde-palette-backdrop")
    );
    const hasUrlbar = !!doc.querySelector("#onde-top-urlbar #urlbar-container");
    if (hasSidebar && hasUrlbar) {
      root.setAttribute("onde-ui-ready", "true");
    }

    // Journal de vérification pour le test automatique CI Windows
    let isCiRun = false;
    try {
      const env = Cc["@mozilla.org/process/environment;1"].getService(Ci.nsIEnvironment);
      const uiLog = env.get("ONDE_UI_LOG");
      if (uiLog) {
        isCiRun = true;
        const lf = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
        lf.initWithPath(uiLog);
        const st = Cc["@mozilla.org/network/file-output-stream;1"].createInstance(Ci.nsIFileOutputStream);
        st.init(lf, 0x02 | 0x08 | 0x20, 0o644, 0);
        const line = `UI_OK:sidebar=${hasSidebar},urlbar=${hasUrlbar},graph=${!!win.OndeHistoryGraph},customizer=${!!win.OndeCustomizer}\n`;
        st.write(line, line.length);
        st.close();
      }
    } catch {}

    // Assistant animé de premier lancement (permet de choisir tous ses paramètres dès le début)
    if (!isCiRun && !getBoolPref("onde.onboardingCompleted", false)) {
      win.setTimeout(() => {
        try {
          if (win.gBrowser && win.gBrowser.selectedBrowser) {
            win.gBrowser.selectedBrowser.loadURI(Services.io.newURI(ONDE_WELCOME_URL), {
              triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
            });
          }
        } catch {}
      }, 120);
    }
  } catch (e) {
    console.error("[Onde] Erreur d'initialisation UI:", e);
  }
})(this);
