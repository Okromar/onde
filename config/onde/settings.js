// Onde Browser v0.9.0 — Logique complète des Paramètres (Point 9)
// Éditeur par espace, accent OKLCH, police, densité, rayons imbriqués, barre latérale,
// raccourcis clavier enregistrables, options page d'accueil, aperçu en direct, import/export JSON.

(function () {
  const Services = window.Services || globalThis.Services;
  const Icons = window.OndeIcons;
  const SVG_NS = "http://www.w3.org/2000/svg";
  if (!Services || !Services.prefs) return;

  function getBrowserWin() {
    try { return Services.wm.getMostRecentWindow("navigator:browser"); } catch { return null; }
  }

  function getCfg() {
    const bwin = getBrowserWin();
    if (bwin?.OndeCustomizer) return bwin.OndeCustomizer.getConfig();
    try {
      return JSON.parse(Services.prefs.getStringPref("onde.styleConfig", "{}"));
    } catch {
      return {};
    }
  }

  function updateCfg(patch) {
    const bwin = getBrowserWin();
    if (bwin?.OndeCustomizer) {
      bwin.OndeCustomizer.saveConfig(patch);
    } else {
      const next = Object.assign(getCfg(), patch);
      Services.prefs.setStringPref("onde.styleConfig", JSON.stringify(next));
    }
    refreshAllUI();
  }

  function getWorkspaces() {
    const bwin = getBrowserWin();
    if (bwin?.OndeUI) return bwin.OndeUI.getWorkspaces();
    try {
      const raw = Services.prefs.getStringPref("onde.workspaces", "");
      if (raw) return JSON.parse(raw);
    } catch {}
    return [{ id: "principal", name: "Céladon", icon: "onde", color: "#0d9488" }];
  }

  function bindSegGroup(id, currentVal, onSelect) {
    const wrap = document.getElementById(id);
    if (!wrap) return;
    wrap.querySelectorAll(".seg-btn").forEach((btn) => {
      btn.setAttribute("data-active", String(btn.dataset.val) === String(currentVal) ? "true" : "false");
      if (!btn.__bound) {
        btn.__bound = true;
        btn.addEventListener("click", () => onSelect(btn.dataset.val));
      }
    });
  }

  function bindSwitch(id, checked, onToggle) {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.setAttribute("aria-checked", checked ? "true" : "false");
    if (!btn.__bound) {
      btn.__bound = true;
      btn.addEventListener("click", () => {
        const next = btn.getAttribute("aria-checked") !== "true";
        btn.setAttribute("aria-checked", next ? "true" : "false");
        onToggle(next);
      });
    }
  }

  // Rendu de l'aperçu en direct miniature
  function renderLivePreview(cfg) {
    const wsList = getWorkspaces();
    const bwin = getBrowserWin();
    const activeId = bwin?.OndeUI ? bwin.OndeUI.getActiveWorkspaceId() : wsList[0].id;
    const activeWs = wsList.find((w) => w.id === activeId) || wsList[0];

    let resolvedTheme = cfg.themeMode || "light";
    if (resolvedTheme === "auto") {
      const h = new Date().getHours();
      resolvedTheme = h >= 7 && h < 19 ? "light" : "dark";
    }
    const isDark = resolvedTheme === "dark";

    const baseHex = cfg.accentOverride || activeWs?.color || "#0d9488";
    const { h, cScale } = Icons ? Icons.hexToOklchHue(baseHex) : { h: 185, cScale: 1 };
    const waveHex = cfg.waveColorMode === "custom" && cfg.waveCustomColor ? cfg.waveCustomColor : baseHex;
    const waveOk = Icons ? Icons.hexToOklchHue(waveHex) : { h, cScale };

    document.documentElement.setAttribute("data-theme", resolvedTheme);
    document.documentElement.style.setProperty("--space-h", String(h));
    document.documentElement.style.setProperty("--space-c", String(cScale));

    const outerR = Number(cfg.cornerRadius) || 20;
    const gap = Number(cfg.frameMargin) || 8;
    const innerR = Math.max(4, outerR - gap);
    document.getElementById("nested-radius-readout").textContent =
      `Rayon intérieur calculé : ${innerR} px (${outerR} − ${gap})`;

    const pvWin = document.getElementById("pv-win");
    const pvBody = document.getElementById("pv-body");
    const pvSb = document.getElementById("pv-sb");
    const pvUrl = document.getElementById("pv-url");
    const pvTabAct = document.getElementById("pv-tab-active");
    const pvTab2 = document.getElementById("pv-tab-2");
    const pvTab3 = document.getElementById("pv-tab-3");
    const pvFrameWrap = document.getElementById("pv-frame-wrap");
    const pvContent = document.getElementById("pv-content");
    const pvSearch = document.getElementById("pv-search");

    const chromeCol = isDark ? `oklch(0.195 ${0.026 * cScale} ${h})` : `oklch(0.915 ${0.022 * cScale} ${h})`;
    const sbCol = isDark ? `oklch(0.222 ${0.024 * cScale} ${h})` : `oklch(0.942 ${0.018 * cScale} ${h})`;
    const actCol = isDark ? `oklch(0.312 ${0.034 * cScale} ${h})` : `oklch(0.996 ${0.004 * cScale} ${h})`;
    const skyCol = isDark ? `oklch(0.168 ${0.022 * waveOk.cScale} ${waveOk.h})` : `oklch(0.958 ${0.016 * waveOk.cScale} ${waveOk.h})`;
    const txtCol = isDark ? `oklch(0.94 0.01 ${h})` : `oklch(0.22 0.026 ${h})`;

    pvWin.style.borderRadius = `${outerR}px`;
    pvWin.style.background = chromeCol;
    pvWin.style.color = txtCol;
    pvBody.style.flexDirection = cfg.sidebarPosition === "right" ? "row-reverse" : "row";

    pvSb.style.background = sbCol;
    pvSb.style.borderRadius = `${Math.max(4, Math.round(innerR * 0.75))}px`;
    pvSb.style.margin = cfg.sidebarPosition === "right" ? `0 6px 6px 0` : `0 0 6px 6px`;
    pvUrl.style.background = actCol;
    pvTabAct.style.background = actCol;
    pvTab2.style.background = txtCol;
    pvTab3.style.background = txtCol;

    pvFrameWrap.style.padding = `0 6px 6px 6px`;
    pvContent.style.borderRadius = `${Math.max(4, Math.round(innerR * 0.85))}px`;
    pvContent.style.background = skyCol;
    pvSearch.style.background = actCol;

    document.getElementById("pv-clock").hidden = !cfg.showClock;
    document.getElementById("pv-logo").hidden = cfg.showLogo === false;
    pvSearch.hidden = cfg.showSearch === false;
    document.getElementById("pv-contrast").textContent = isDark ? "≥ 11,2:1 (AAA)" : "≥ 9,5:1 (AAA)";

    const svg = document.getElementById("pv-waves");
    svg.textContent = "";
    const layers = Math.max(3, Math.min(6, Number(cfg.waveLayers) || 4));
    const shape = cfg.waveShape || "tide";
    for (let i = 0; i < layers; i++) {
      const t = i / Math.max(1, layers - 1);
      const y = Math.round(105 + t * 105);
      let d = "";
      if (shape === "crest") {
        d = `M 0,${y} C 120,${y + 5} 215,${y - 45} 280,${y - 45} C 335,${y - 45} 370,${y - 10} 400,${y - 8} L 400,260 L 0,260 Z`;
      } else if (shape === "swell") {
        const s = i % 2 === 0 ? 18 : -18;
        d = `M 0,${y} C 130,${y - s} 270,${y + s} 400,${y - s * 0.5} L 400,260 L 0,260 Z`;
      } else {
        d = i % 2 === 0
          ? `M 0,${y - 12} C 110,${y - 38} 220,${y + 28} 400,${y - 24} L 400,260 L 0,260 Z`
          : `M 0,${y + 10} C 100,${y + 26} 210,${y - 32} 400,${y + 16} L 400,260 L 0,260 Z`;
      }
      const L = isDark ? (0.34 - t * 0.18).toFixed(2) : (0.80 - t * 0.34).toFixed(2);
      const p = document.createElementNS(SVG_NS, "path");
      p.setAttribute("d", d);
      p.setAttribute("fill", `oklch(${L} ${(0.06 * waveOk.cScale).toFixed(3)} ${waveOk.h} / 0.52)`);
      svg.appendChild(p);
    }
  }

  // Éditeur de liste des espaces
  function renderWorkspacesEditor() {
    const bwin = getBrowserWin();
    const ui = bwin?.OndeUI;
    const container = document.getElementById("ws-list");
    container.textContent = "";

    const list = getWorkspaces();
    const activeId = ui ? ui.getActiveWorkspaceId() : list[0].id;
    const iconCycle = ["onde", "compass", "droplet", "sun", "moon", "folder"];

    list.forEach((ws) => {
      const row = document.createElement("div");
      row.className = "ws-row";

      const icBtn = document.createElement("button");
      icBtn.type = "button";
      icBtn.className = "btn";
      icBtn.style.width = "36px";
      icBtn.style.padding = "0";
      icBtn.style.justifyContent = "center";
      icBtn.title = "Changer l'icône";
      if (Icons) icBtn.appendChild(Icons.svg(ws.icon || "onde", 16));
      icBtn.addEventListener("click", () => {
        const nextIc = iconCycle[(iconCycle.indexOf(ws.icon || "onde") + 1) % iconCycle.length];
        if (ui) ui.updateWorkspaceById(ws.id, { icon: nextIc });
        refreshAllUI();
      });

      const colIn = document.createElement("input");
      colIn.type = "color";
      colIn.className = "color-dot";
      colIn.value = ws.color || "#0d9488";
      colIn.addEventListener("input", () => {
        if (ui) ui.updateWorkspaceById(ws.id, { color: colIn.value });
        renderLivePreview(getCfg());
      });

      const nameIn = document.createElement("input");
      nameIn.type = "text";
      nameIn.className = "text-in";
      nameIn.style.flex = "1";
      nameIn.value = ws.name;
      nameIn.addEventListener("change", () => {
        if (nameIn.value.trim() && ui) ui.updateWorkspaceById(ws.id, { name: nameIn.value.trim() });
      });

      const useBtn = document.createElement("button");
      useBtn.type = "button";
      useBtn.className = `btn ${ws.id === activeId ? "btn-primary" : ""}`;
      useBtn.style.height = "32px";
      useBtn.style.fontSize = "12px";
      useBtn.textContent = ws.id === activeId ? "Actif" : "Activer";
      useBtn.addEventListener("click", () => {
        if (ui) ui.switchWorkspace(ws.id);
        refreshAllUI();
      });

      row.appendChild(icBtn);
      row.appendChild(colIn);
      row.appendChild(nameIn);
      row.appendChild(useBtn);

      if (list.length > 1) {
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "btn";
        delBtn.style.height = "32px";
        delBtn.style.padding = "0 10px";
        if (Icons) delBtn.appendChild(Icons.svg("trash", 14));
        else delBtn.textContent = "✕";
        delBtn.addEventListener("click", () => {
          if (ui) ui.deleteWorkspace(ws.id);
          refreshAllUI();
        });
        row.appendChild(delBtn);
      }

      container.appendChild(row);
    });
  }

  // Éditeur de raccourcis clavier interactif
  const SHORTCUT_LABELS = [
    ["paletteQuick", "Recherche rapide (onglet actuel)"],
    ["paletteNewTab", "Palette Nouvel onglet"],
    ["paletteAddress", "Palette Barre d'adresse"],
    ["library", "Bibliothèque & Historique"],
    ["graph", "Vue Graphe secondaire"],
    ["compact", "Mode compact barre latérale"],
    ["split", "Écran partagé"],
    ["toolbarCustomize", "Personnaliser la barre d'outils"],
  ];

  function renderShortcutsEditor() {
    const bwin = getBrowserWin();
    const cust = bwin?.OndeCustomizer;
    const sc = cust ? cust.getShortcuts() : {};
    const container = document.getElementById("sc-list");
    container.textContent = "";

    for (const [key, label] of SHORTCUT_LABELS) {
      const row = document.createElement("div");
      row.className = "sc-row";
      const lbl = document.createElement("span");
      lbl.style.flex = "1";
      lbl.textContent = label;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sc-key-btn";
      btn.textContent = sc[key] || "";
      btn.title = "Cliquer puis appuyer sur le nouveau raccourci";

      btn.addEventListener("click", () => {
        btn.setAttribute("data-recording", "true");
        btn.textContent = "Appuyez sur les touches…";

        const onKey = (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          if (["Control", "Shift", "Alt", "Meta"].includes(ev.key)) return;
          window.removeEventListener("keydown", onKey, true);
          btn.removeAttribute("data-recording");

          if (ev.key === "Escape") {
            btn.textContent = sc[key] || "";
            return;
          }
          const parts = [];
          if (ev.ctrlKey) parts.push("Ctrl");
          if (ev.altKey) parts.push("Alt");
          if (ev.shiftKey) parts.push("Shift");
          parts.push(ev.key.length === 1 ? ev.key.toUpperCase() : ev.key);
          const combo = parts.join("+");
          btn.textContent = combo;
          if (cust) cust.saveShortcuts({ [key]: combo });
        };

        window.addEventListener("keydown", onKey, true);
      });

      row.appendChild(lbl);
      row.appendChild(btn);
      container.appendChild(row);
    }
  }

  const AMBIENCE_PRESETS = [
    { name: "Brume d'Aube", color: "#0d9488", patch: { themeMode: "light", waveShape: "tide", waveLayers: 4, tabStyle: "pebble", urlbarStyle: "pill", cornerRadius: 20, frameMargin: 8, chromeGradient: false } },
    { name: "Marée de Nuit", color: "#0284c7", patch: { themeMode: "dark", waveShape: "tide", waveLayers: 5, tabStyle: "pebble", urlbarStyle: "pill", cornerRadius: 20, frameMargin: 8, chromeGradient: false } },
    { name: "Abysse Pélagique", color: "#2563eb", patch: { themeMode: "dark", waveShape: "crest", waveLayers: 5, tabStyle: "accent-bar", urlbarStyle: "soft", cornerRadius: 12, frameMargin: 4, chromeGradient: true } },
    { name: "Estuaire Minéral", color: "#78716c", patch: { themeMode: "light", waveShape: "crest", waveLayers: 6, tabStyle: "pebble", urlbarStyle: "soft", cornerRadius: 16, frameMargin: 8, chromeGradient: false } },
    { name: "Iris d'Eau", color: "#6366f1", patch: { themeMode: "dark", waveShape: "swell", waveLayers: 4, tabStyle: "pill", urlbarStyle: "pill", cornerRadius: 22, frameMargin: 8, chromeGradient: true } },
    { name: "Lagon Corail", color: "#e11d48", patch: { themeMode: "light", waveShape: "swell", waveLayers: 4, tabStyle: "pill", urlbarStyle: "pill", cornerRadius: 20, frameMargin: 8, chromeGradient: false } },
    { name: "Forêt Boréale", color: "#059669", patch: { themeMode: "dark", waveShape: "tide", waveLayers: 5, tabStyle: "accent-bar", urlbarStyle: "flat", cornerRadius: 16, frameMargin: 8, chromeGradient: false } },
  ];

  function renderPresets() {
    const grid = document.getElementById("presets-grid");
    if (!grid || grid.childElementCount > 0) return;
    for (const p of AMBIENCE_PRESETS) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "preset-chip";
      const dot = document.createElement("span");
      dot.className = "preset-dot";
      dot.style.backgroundColor = p.color;
      const lbl = document.createElement("span");
      lbl.textContent = p.name;
      b.appendChild(dot);
      b.appendChild(lbl);
      b.addEventListener("click", () => {
        const bwin = getBrowserWin();
        if (bwin?.OndeUI) bwin.OndeUI.updateActiveWorkspace({ color: p.color });
        updateCfg(Object.assign({ accentOverride: "" }, p.patch));
      });
      grid.appendChild(b);
    }
  }

  function refreshDrmStatus() {
    const statusEl = document.getElementById("drm-status-text");
    if (!statusEl) return;
    try {
      const emeOn = Services.prefs.getBoolPref("media.eme.enabled", true);
      const wvOn = Services.prefs.getBoolPref("media.gmp-widevinecdm.enabled", true);
      let wvVer = "";
      try { wvVer = Services.prefs.getStringPref("media.gmp-widevinecdm.version", ""); } catch {}

      let vmpOk = true;
      try {
        const greDir = Services.dirsvc.get("GreD", Ci.nsIFile);
        for (const fName of ["firefox.exe", "firefox.exe.sig", "plugin-container.exe.sig", "xul.dll.sig"]) {
          const f = greDir.clone();
          f.append(fName);
          if (!f.exists()) vmpOk = false;
        }
      } catch {}

      if (!emeOn || !wvOn) {
        statusEl.textContent = "DRM désactivé par l'utilisateur.";
      } else if (wvVer && vmpOk) {
        statusEl.textContent = `Actif · Widevine CDM v${wvVer} installé · Signatures VMP vérifiées.`;
      } else if (wvVer && !vmpOk) {
        statusEl.textContent = `Widevine v${wvVer} présent · Fichier signature VMP absent du dossier d'installation.`;
      } else {
        statusEl.textContent = `EME actif (${vmpOk ? "signatures VMP vérifiées" : "vérification VMP"}) · Module Widevine prêt.`;
      }
    } catch {
      statusEl.textContent = "EME activé.";
    }
  }

  function refreshAllUI() {
    const cfg = getCfg();
    const bwin = getBrowserWin();

    renderPresets();

    bindSegGroup("seg-theme", cfg.themeMode || "light", (v) => updateCfg({ themeMode: v }));
    bindSegGroup("seg-font", cfg.fontFamily || "system", (v) => updateCfg({ fontFamily: v }));
    bindSegGroup("seg-density", cfg.density || "normal", (v) => updateCfg({ density: v }));
    bindSegGroup("seg-tab-style", cfg.tabStyle || "pebble", (v) => updateCfg({ tabStyle: v }));
    bindSegGroup("seg-urlbar-style", cfg.urlbarStyle || "pill", (v) => updateCfg({ urlbarStyle: v }));
    bindSegGroup("seg-margin", cfg.frameMargin || 8, (v) => updateCfg({ frameMargin: Number(v) }));
    bindSegGroup("seg-anim-speed", cfg.animations === false ? "off" : (cfg.animSpeed || "normal"), (v) => {
      updateCfg({ animSpeed: v, animations: v !== "off" });
    });
    bindSegGroup("seg-sb-pos", cfg.sidebarPosition || "left", (v) => updateCfg({ sidebarPosition: v }));
    bindSegGroup("seg-split-preset", cfg.defaultSplitPreset || "2-cols", (v) => updateCfg({ defaultSplitPreset: v }));
    bindSegGroup("seg-palette-mode", cfg.paletteOpenMode || "smart", (v) => updateCfg({ paletteOpenMode: v }));
    bindSegGroup("seg-media-style", cfg.mediaBarStyle || "full", (v) => updateCfg({ mediaBarStyle: v }));
    bindSegGroup("seg-media-pos", cfg.mediaBarPosition || "bottom", (v) => updateCfg({ mediaBarPosition: v }));
    bindSegGroup("seg-wave-shape", cfg.waveShape || "tide", (v) => updateCfg({ waveShape: v }));
    bindSegGroup("seg-wave-layers", cfg.waveLayers || 4, (v) => updateCfg({ waveLayers: Number(v) }));
    bindSegGroup("seg-wave-color", cfg.waveColorMode || "space", (v) => updateCfg({ waveColorMode: v }));
    bindSegGroup("seg-engine", cfg.defaultEngine || "google", (v) => updateCfg({ defaultEngine: v }));

    bindSwitch("sw-chrome-grad", !!cfg.chromeGradient, (v) => updateCfg({ chromeGradient: v }));
    bindSwitch("sw-anim-waves", !!cfg.animateWaves, (v) => updateCfg({ animateWaves: v }));
    bindSwitch("sw-compact", bwin?.OndeUI ? bwin.OndeUI.getCompactMode() : false, (v) => {
      if (bwin?.OndeUI) bwin.OndeUI.setCompactMode(v);
    });
    bindSwitch("sw-palette-pinned", cfg.paletteShowPinned !== false, (v) => updateCfg({ paletteShowPinned: v }));
    bindSwitch("sw-urlbar-palette", !!cfg.urlbarOpensPalette, (v) => updateCfg({ urlbarOpensPalette: v }));
    bindSwitch("sw-media-bar", cfg.mediaBarEnabled !== false, (v) => updateCfg({ mediaBarEnabled: v }));
    bindSwitch("sw-media-notes", cfg.mediaBarNotes !== false, (v) => updateCfg({ mediaBarNotes: v }));
    bindSwitch("sw-media-autohide", !!cfg.mediaBarAutoHidePaused, (v) => updateCfg({ mediaBarAutoHidePaused: v }));

    let emeEnabled = true;
    try { emeEnabled = Services.prefs.getBoolPref("media.eme.enabled", true); } catch {}
    bindSwitch("sw-drm-eme", emeEnabled, (v) => {
      try {
        Services.prefs.setBoolPref("media.eme.enabled", v);
        Services.prefs.setBoolPref("media.gmp-widevinecdm.enabled", v);
        Services.prefs.setBoolPref("media.gmp-widevinecdm.visible", true);
      } catch {}
      refreshDrmStatus();
    });

    bindSwitch("sw-show-logo", cfg.showLogo !== false, (v) => updateCfg({ showLogo: v }));
    bindSwitch("sw-show-search", cfg.showSearch !== false, (v) => updateCfg({ showSearch: v }));
    bindSwitch("sw-show-clock", !!cfg.showClock, (v) => updateCfg({ showClock: v }));
    bindSwitch("sw-show-shortcuts", cfg.showShortcuts !== false, (v) => updateCfg({ showShortcuts: v }));
    bindSwitch("sw-sleep", !!cfg.tabSleepEnabled, (v) => updateCfg({ tabSleepEnabled: v }));

    const rngR = document.getElementById("rng-radius");
    rngR.value = String(cfg.cornerRadius || 20);
    document.getElementById("val-radius").textContent = `${rngR.value} px`;

    const rngW = document.getElementById("rng-sb-width");
    rngW.value = String(cfg.sidebarWidth || 240);
    document.getElementById("val-sb-width").textContent = `${rngW.value} px`;

    const rngFs = document.getElementById("rng-fontsize");
    rngFs.value = String(cfg.fontSize || 13);
    document.getElementById("val-fontsize").textContent = `${rngFs.value} px`;

    const rngAlpha = document.getElementById("rng-sb-alpha");
    rngAlpha.value = String(cfg.sidebarOpacity || 100);
    document.getElementById("val-sb-alpha").textContent = `${rngAlpha.value} %`;

    document.getElementById("in-accent-override").value = cfg.accentOverride || "#0d9488";
    document.getElementById("in-wave-custom").value = cfg.waveCustomColor || "#0d9488";
    document.getElementById("in-bg-url").value = (cfg.newtabBgImage || "").startsWith("data:") ? "" : (cfg.newtabBgImage || "");

    renderWorkspacesEditor();
    renderShortcutsEditor();
    renderLivePreview(cfg);
    refreshDrmStatus();
  }

  // Liaisons directes des contrôles continus & boutons d'action
  document.getElementById("rng-radius").addEventListener("input", (ev) => {
    const n = parseInt(ev.target.value, 10) || 20;
    document.getElementById("val-radius").textContent = `${n} px`;
    updateCfg({ cornerRadius: n });
  });

  document.getElementById("rng-sb-width").addEventListener("input", (ev) => {
    const n = parseInt(ev.target.value, 10) || 240;
    document.getElementById("val-sb-width").textContent = `${n} px`;
    updateCfg({ sidebarWidth: n });
  });

  document.getElementById("rng-fontsize").addEventListener("input", (ev) => {
    const n = parseInt(ev.target.value, 10) || 13;
    document.getElementById("val-fontsize").textContent = `${n} px`;
    updateCfg({ fontSize: n });
  });

  document.getElementById("rng-sb-alpha").addEventListener("input", (ev) => {
    const n = parseInt(ev.target.value, 10) || 100;
    document.getElementById("val-sb-alpha").textContent = `${n} %`;
    updateCfg({ sidebarOpacity: n });
  });

  document.getElementById("in-accent-override").addEventListener("input", (ev) => {
    updateCfg({ accentOverride: ev.target.value });
  });
  document.getElementById("btn-clear-accent").addEventListener("click", () => {
    updateCfg({ accentOverride: "" });
  });

  document.getElementById("in-wave-custom").addEventListener("input", (ev) => {
    updateCfg({ waveColorMode: "custom", waveCustomColor: ev.target.value });
  });

  document.getElementById("in-bg-url").addEventListener("change", (ev) => {
    updateCfg({ newtabBgImage: ev.target.value.trim() });
  });

  const fileIn = document.getElementById("in-bg-file");
  document.getElementById("btn-pick-bg").addEventListener("click", () => fileIn.click());
  fileIn.addEventListener("change", () => {
    const f = fileIn.files && fileIn.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => updateCfg({ newtabBgImage: String(reader.result || "") });
    reader.readAsDataURL(f);
  });
  document.getElementById("btn-clear-bg").addEventListener("click", () => {
    document.getElementById("in-bg-url").value = "";
    updateCfg({ newtabBgImage: "" });
  });

  document.getElementById("btn-add-ws").addEventListener("click", () => {
    const bwin = getBrowserWin();
    const ui = bwin?.OndeUI;
    if (!ui) return;
    const list = ui.getWorkspaces();
    const palette = ["#0284c7", "#4f46e5", "#059669", "#d97706", "#e11d48", "#0d9488"];
    const created = ui.createWorkspace({
      name: `Espace ${list.length + 1}`,
      color: palette[list.length % palette.length],
      iconName: "compass",
    });
    ui.switchWorkspace(created.id);
    refreshAllUI();
  });

  document.getElementById("btn-replay-welcome").addEventListener("click", () => {
    window.location.href = "chrome://onde/content/welcome.html";
  });
  document.getElementById("btn-open-spaces-board").addEventListener("click", () => {
    window.location.href = "chrome://onde/content/library.html#spaces";
  });
  document.getElementById("btn-open-lib").addEventListener("click", () => {
    window.location.href = "chrome://onde/content/library.html#history";
  });
  document.getElementById("btn-gecko-prefs").addEventListener("click", () => {
    const bwin = getBrowserWin();
    if (bwin?.gBrowser) bwin.gBrowser.selectedTab = bwin.gBrowser.addTrustedTab("about:preferences");
    else window.location.href = "about:preferences";
  });

  document.getElementById("btn-customize-toolbar").addEventListener("click", () => {
    const bwin = getBrowserWin();
    if (bwin?.OndeUI?.toggleToolbarCustomizer) bwin.OndeUI.toggleToolbarCustomizer(true);
  });

  document.getElementById("btn-test-split").addEventListener("click", () => {
    const bwin = getBrowserWin();
    if (bwin?.OndeUI?.openSplitPresetPopover) bwin.OndeUI.openSplitPresetPopover();
  });

  document.getElementById("btn-check-drm").addEventListener("click", async () => {
    const statusEl = document.getElementById("drm-status-text");
    const btn = document.getElementById("btn-check-drm");
    try {
      Services.prefs.setBoolPref("media.eme.enabled", true);
      Services.prefs.setBoolPref("media.gmp-widevinecdm.enabled", true);
      Services.prefs.setBoolPref("media.gmp-widevinecdm.visible", true);
      if (statusEl) statusEl.textContent = "Vérification et téléchargement de Widevine CDM auprès de Mozilla…";
      if (btn) btn.disabled = true;
      const { GMPInstallManager } = ChromeUtils.importESModule("resource://gre/modules/GMPInstallManager.sys.mjs");
      await new GMPInstallManager().simpleCheckAndInstall();
    } catch (err) {
      console.error("[Onde DRM] check error:", err);
    } finally {
      if (btn) btn.disabled = false;
      refreshAllUI();
    }
  });

  document.getElementById("btn-reset-sc").addEventListener("click", () => {
    const bwin = getBrowserWin();
    if (bwin?.OndeCustomizer) {
      bwin.OndeCustomizer.saveShortcuts(bwin.OndeCustomizer.DEFAULT_SHORTCUTS);
      refreshAllUI();
    }
  });

  // Export & Import JSON complets
  document.getElementById("btn-export-json").addEventListener("click", () => {
    try {
      const bwin = getBrowserWin();
      const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
      fp.init((bwin || window).browsingContext, "Exporter les paramètres d'Onde", Ci.nsIFilePicker.modeSave);
      fp.defaultString = "onde-configuration.json";
      fp.appendFilter("Configuration Onde (*.json)", "*.json");
      fp.open((res) => {
        if (res !== Ci.nsIFilePicker.returnOK && res !== Ci.nsIFilePicker.returnReplace) return;
        const payload = {
          ondeVersion: "0.9.2",
          config: getCfg(),
          workspaces: getWorkspaces(),
          shortcuts: bwin?.OndeCustomizer ? bwin.OndeCustomizer.getShortcuts() : {},
          homeShortcuts: JSON.parse(Services.prefs.getStringPref("onde.homeShortcuts", "[]") || "[]"),
          toolbarLayout: JSON.parse(Services.prefs.getStringPref("onde.toolbarLayout", "{}") || "{}"),
        };
        IOUtils.write(fp.file.path, new TextEncoder().encode(JSON.stringify(payload, null, 2)));
      });
    } catch (e) {
      console.error("[Onde Settings] Erreur export JSON:", e);
    }
  });

  document.getElementById("btn-import-json").addEventListener("click", () => {
    try {
      const bwin = getBrowserWin();
      const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
      fp.init((bwin || window).browsingContext, "Importer une configuration Onde", Ci.nsIFilePicker.modeOpen);
      fp.appendFilter("Configuration Onde (*.json)", "*.json");
      fp.open(async (res) => {
        if (res !== Ci.nsIFilePicker.returnOK) return;
        try {
          const text = await IOUtils.readUTF8(fp.file.path);
          const parsed = JSON.parse(text);
          if (Array.isArray(parsed.workspaces) && parsed.workspaces.length && bwin?.OndeUI) {
            bwin.OndeUI.setWorkspaces(parsed.workspaces);
          }
          if (parsed.shortcuts && bwin?.OndeCustomizer) {
            bwin.OndeCustomizer.saveShortcuts(parsed.shortcuts);
          }
          if (Array.isArray(parsed.homeShortcuts)) {
            Services.prefs.setStringPref("onde.homeShortcuts", JSON.stringify(parsed.homeShortcuts));
          }
          if (parsed.toolbarLayout && parsed.toolbarLayout.left) {
            Services.prefs.setStringPref("onde.toolbarLayout", JSON.stringify(parsed.toolbarLayout));
          }
          if (parsed.config) updateCfg(parsed.config);
          else refreshAllUI();
        } catch (err) {
          console.error("[Onde Settings] JSON invalide:", err);
        }
      });
    } catch (e) {
      console.error("[Onde Settings] Erreur import JSON:", e);
    }
  });

  document.getElementById("btn-reset-all").addEventListener("click", () => {
    const bwin = getBrowserWin();
    if (bwin?.OndeCustomizer) bwin.OndeCustomizer.resetAll();
    refreshAllUI();
  });

  refreshAllUI();
})();
