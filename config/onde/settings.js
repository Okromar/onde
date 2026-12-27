// Onde Browser — Logique de la page Paramètres d'Onde (settings.html)

(function () {
  const Services = window.Services || globalThis.Services;
  if (!Services || !Services.prefs) return;

  const PRESETS = [
    { name: "Zen Océan", accent: "#38bdf8", bgDark: "#13161c", themeMode: "dark", tint: 8 },
    { name: "Obsidian Nuit", accent: "#a855f7", bgDark: "#111018", themeMode: "dark", tint: 9 },
    { name: "Ardoise Pure", accent: "#64748b", bgDark: "#0f1115", themeMode: "dark", tint: 5 },
    { name: "Forêt Calme", accent: "#10b981", bgDark: "#101715", themeMode: "dark", tint: 8 },
    { name: "Sable Clair", accent: "#2563eb", bgLight: "#f3f4f6", themeMode: "light", tint: 5 },
  ];

  function getTopBrowserWin() {
    try {
      return Services.wm.getMostRecentWindow("navigator:browser");
    } catch {
      return null;
    }
  }

  function loadCfg() {
    try {
      const raw = Services.prefs.getStringPref("onde.styleConfig", "");
      if (raw) return JSON.parse(raw);
    } catch {}
    return {};
  }

  function saveCfg(patch) {
    const next = Object.assign(loadCfg(), patch);
    Services.prefs.setStringPref("onde.styleConfig", JSON.stringify(next));
    const bwin = getTopBrowserWin();
    if (bwin && bwin.OndeCustomizer && bwin.OndeCustomizer.reloadAndApply) {
      bwin.OndeCustomizer.reloadAndApply();
    }
    syncLocalTheme(next);
  }

  function loadWorkspaces() {
    try {
      const raw = Services.prefs.getStringPref("onde.workspaces", "");
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list) && list.length) return list;
      }
    } catch {}
    return [{ id: "principal", name: "Principal", emoji: "", color: "#38bdf8", gradient: false, color2: "#6366f1" }];
  }

  function saveWorkspaces(list) {
    const bwin = getTopBrowserWin();
    if (bwin && bwin.OndeUI) {
      bwin.OndeUI.setWorkspaces(list);
    } else {
      Services.prefs.setStringPref("onde.workspaces", JSON.stringify(list));
    }
    syncLocalTheme(loadCfg());
  }

  function syncLocalTheme(cfg) {
    let theme = cfg.themeMode || "dark";
    if (theme === "auto") {
      const h = new Date().getHours();
      theme = h >= 7 && h < 19 ? "light" : "dark";
    }
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.style.setProperty(
      "--bg-base",
      theme === "light" ? (cfg.customBgLight || "#f2f4f8") : (cfg.customBgDark || "#13161c")
    );
    document.documentElement.style.setProperty("--tint", `${typeof cfg.bgTintStrength === "number" ? cfg.bgTintStrength : 8}%`);

    const list = loadWorkspaces();
    let activeId = "";
    try { activeId = Services.prefs.getStringPref("onde.activeWorkspace", ""); } catch {}
    const ws = list.find((w) => w.id === activeId) || list[0];
    if (ws && ws.color) document.documentElement.style.setProperty("--accent", ws.color);
  }

  const cfg = loadCfg();
  syncLocalTheme(cfg);

  // Contrôles
  const elTheme = document.getElementById("s-theme");
  const elBgDark = document.getElementById("s-bg-dark");
  const elBgLight = document.getElementById("s-bg-light");
  const elTint = document.getElementById("s-tint");
  const elTintVal = document.getElementById("s-tint-val");
  const elCompact = document.getElementById("s-compact");
  const elPos = document.getElementById("s-pos");
  const elWidth = document.getElementById("s-width");
  const elWidthVal = document.getElementById("s-width-val");
  const elRadius = document.getElementById("s-radius");
  const elRadiusVal = document.getElementById("s-radius-val");
  const elNtContent = document.getElementById("s-newtab-content");
  const elEngine = document.getElementById("s-engine");
  const elSleep = document.getElementById("s-sleep");

  elTheme.value = cfg.themeMode || "dark";
  elBgDark.value = cfg.customBgDark || "#13161c";
  elBgLight.value = cfg.customBgLight || "#f2f4f8";
  elTint.value = String(typeof cfg.bgTintStrength === "number" ? cfg.bgTintStrength : 8);
  elTintVal.textContent = `${elTint.value}%`;
  try { elCompact.checked = Services.prefs.getBoolPref("onde.compactMode", false); } catch {}
  elPos.value = cfg.sidebarPosition || "left";
  elWidth.value = String(cfg.sidebarWidth || 248);
  elWidthVal.textContent = `${elWidth.value}px`;
  elRadius.value = String(typeof cfg.cornerRadius === "number" ? cfg.cornerRadius : 12);
  elRadiusVal.textContent = `${elRadius.value}px`;
  elNtContent.value = cfg.newtabContent || "search";
  elEngine.value = cfg.defaultEngine || "google";
  elSleep.checked = !!cfg.tabSleepEnabled;

  elTheme.addEventListener("change", () => saveCfg({ themeMode: elTheme.value }));
  elBgDark.addEventListener("input", () => saveCfg({ customBgDark: elBgDark.value }));
  elBgLight.addEventListener("input", () => saveCfg({ customBgLight: elBgLight.value }));
  elTint.addEventListener("input", () => {
    const n = parseInt(elTint.value, 10) || 0;
    elTintVal.textContent = `${n}%`;
    saveCfg({ bgTintStrength: n });
  });
  elCompact.addEventListener("change", () => {
    const bwin = getTopBrowserWin();
    if (bwin && bwin.OndeUI && bwin.OndeUI.setCompactMode) {
      bwin.OndeUI.setCompactMode(elCompact.checked);
    } else {
      Services.prefs.setBoolPref("onde.compactMode", elCompact.checked);
    }
  });
  elPos.addEventListener("change", () => saveCfg({ sidebarPosition: elPos.value }));
  elWidth.addEventListener("input", () => {
    const n = parseInt(elWidth.value, 10) || 248;
    elWidthVal.textContent = `${n}px`;
    saveCfg({ sidebarWidth: n });
  });
  elRadius.addEventListener("input", () => {
    const n = parseInt(elRadius.value, 10) || 0;
    elRadiusVal.textContent = `${n}px`;
    saveCfg({ cornerRadius: n });
  });
  elNtContent.addEventListener("change", () => saveCfg({ newtabContent: elNtContent.value }));
  elEngine.addEventListener("change", () => saveCfg({ defaultEngine: elEngine.value }));
  elSleep.addEventListener("change", () => saveCfg({ tabSleepEnabled: elSleep.checked }));

  // Presets
  const presetsWrap = document.getElementById("s-presets");
  for (const p of PRESETS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "preset";
    const sw = document.createElement("span");
    sw.className = "swatch";
    sw.style.backgroundColor = p.accent;
    const lbl = document.createElement("span");
    lbl.style.fontSize = "13px";
    lbl.style.fontWeight = "600";
    lbl.textContent = p.name;
    b.appendChild(sw);
    b.appendChild(lbl);
    b.addEventListener("click", () => {
      const patch = { themeMode: p.themeMode, bgTintStrength: p.tint };
      if (p.bgDark) { patch.customBgDark = p.bgDark; elBgDark.value = p.bgDark; }
      if (p.bgLight) { patch.customBgLight = p.bgLight; elBgLight.value = p.bgLight; }
      elTheme.value = p.themeMode;
      elTint.value = String(p.tint);
      elTintVal.textContent = `${p.tint}%`;
      saveCfg(patch);
      const bwin = getTopBrowserWin();
      if (bwin && bwin.OndeUI) bwin.OndeUI.updateActiveWorkspace({ color: p.accent });
      renderWorkspaces();
    });
    presetsWrap.appendChild(b);
  }

  // Gestion des espaces de travail créés par l'utilisateur
  const wsListEl = document.getElementById("s-ws-list");
  function renderWorkspaces() {
    wsListEl.textContent = "";
    const list = loadWorkspaces();
    list.forEach((ws, idx) => {
      const row = document.createElement("div");
      row.className = "ws-item";

      const col = document.createElement("input");
      col.type = "color";
      col.value = ws.color || "#38bdf8";
      col.addEventListener("input", () => {
        list[idx].color = col.value;
        saveWorkspaces(list);
      });

      const emoji = document.createElement("input");
      emoji.type = "text";
      emoji.value = ws.emoji || "";
      emoji.placeholder = "Emoji";
      emoji.style.width = "62px";
      emoji.style.textAlign = "center";
      emoji.addEventListener("change", () => {
        list[idx].emoji = emoji.value.trim();
        saveWorkspaces(list);
      });

      const name = document.createElement("input");
      name.type = "text";
      name.value = ws.name;
      name.addEventListener("change", () => {
        if (!name.value.trim()) return;
        list[idx].name = name.value.trim();
        saveWorkspaces(list);
      });

      row.appendChild(col);
      row.appendChild(emoji);
      row.appendChild(name);

      if (list.length > 1) {
        const del = document.createElement("button");
        del.type = "button";
        del.className = "btn";
        del.textContent = "Supprimer";
        del.addEventListener("click", () => {
          list.splice(idx, 1);
          saveWorkspaces(list);
          renderWorkspaces();
        });
        row.appendChild(del);
      }
      wsListEl.appendChild(row);
    });
  }
  renderWorkspaces();

  document.getElementById("s-ws-add").addEventListener("click", () => {
    const list = loadWorkspaces();
    const colors = ["#8b5cf6", "#10b981", "#f59e0b", "#f43f5e", "#ec4899", "#38bdf8"];
    const nextCol = colors[list.length % colors.length];
    list.push({
      id: "ws-" + Date.now(),
      name: `Espace ${list.length + 1}`,
      emoji: "",
      color: nextCol,
      gradient: false,
      color2: "#6366f1",
    });
    saveWorkspaces(list);
    renderWorkspaces();
  });

  document.getElementById("open-gecko-prefs").addEventListener("click", () => {
    const bwin = getTopBrowserWin();
    if (bwin && bwin.gBrowser) {
      bwin.gBrowser.selectedTab = bwin.gBrowser.addTrustedTab("about:preferences");
    } else {
      window.location.href = "about:preferences";
    }
  });

  document.getElementById("s-import").addEventListener("click", () => {
    const bwin = getTopBrowserWin();
    try {
      const { MigrationUtils } = ChromeUtils.importESModule("resource:///modules/MigrationUtils.sys.mjs");
      MigrationUtils.showMigrationWizard(bwin || window, {});
    } catch {
      window.location.href = "about:preferences#general";
    }
  });
})();
