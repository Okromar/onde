// Onde Browser v0.8.0 — Logique de la page Paramètres d'Onde (settings.html)

(function () {
  const Services = window.Services || globalThis.Services;
  if (!Services || !Services.prefs) return;

  const PRESETS = [
    { name: "Zen Classique", accent: "#2b2a2a", themeMode: "classic" },
    { name: "Zen Nuit", accent: "#38bdf8", themeMode: "dark" },
    { name: "Sable Clair", accent: "#2563eb", themeMode: "light" },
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
    return [{ id: "principal", name: "Principal", emoji: "", color: "#2b2a2a", gradient: false, color2: "#626262" }];
  }

  function saveWorkspaces(list) {
    const bwin = getTopBrowserWin();
    if (bwin && bwin.OndeUI) {
      bwin.OndeUI.setWorkspaces(list);
    } else {
      Services.prefs.setStringPref("onde.workspaces", JSON.stringify(list));
    }
  }

  function syncLocalTheme(cfg) {
    let theme = cfg.themeMode || "classic";
    if (theme === "auto") {
      const h = new Date().getHours();
      theme = h >= 7 && h < 19 ? "light" : "dark";
    }
    document.documentElement.setAttribute("data-theme", theme === "light" ? "light" : "dark");
    document.documentElement.style.setProperty("--bg-base", theme === "light" ? "#f2f4f8" : "#1b1b1b");
    document.documentElement.style.setProperty("--tint", "0%");
    document.documentElement.style.setProperty("--accent", "#d9d7d5");
  }

  const cfg = loadCfg();
  syncLocalTheme(cfg);

  const elTheme = document.getElementById("s-theme");
  const elCompact = document.getElementById("s-compact");
  const elPos = document.getElementById("s-pos");
  const elWidth = document.getElementById("s-width");
  const elWidthVal = document.getElementById("s-width-val");
  const elRadius = document.getElementById("s-radius");
  const elRadiusVal = document.getElementById("s-radius-val");
  const elNtContent = document.getElementById("s-newtab-content");
  const elEngine = document.getElementById("s-engine");
  const elSleep = document.getElementById("s-sleep");

  elTheme.value = cfg.themeMode || "classic";
  try { elCompact.checked = Services.prefs.getBoolPref("onde.compactMode", false); } catch {}
  elPos.value = cfg.sidebarPosition || "left";
  elWidth.value = String(cfg.sidebarWidth || 240);
  elWidthVal.textContent = `${elWidth.value}px`;
  elRadius.value = String(typeof cfg.cornerRadius === "number" ? cfg.cornerRadius : 8);
  elRadiusVal.textContent = `${elRadius.value}px`;
  elNtContent.value = cfg.newtabContent === "blank" ? "blank" : "search";
  elEngine.value = cfg.defaultEngine || "google";
  elSleep.checked = !!cfg.tabSleepEnabled;

  elTheme.addEventListener("change", () => saveCfg({ themeMode: elTheme.value }));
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
    const n = parseInt(elWidth.value, 10) || 240;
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

  const presetsWrap = document.getElementById("s-presets");
  for (const p of PRESETS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "preset";
    const sw = document.createElement("span");
    sw.className = "swatch";
    sw.style.backgroundColor = p.themeMode === "classic" ? "#aba7a4" : p.accent;
    const lbl = document.createElement("span");
    lbl.style.fontSize = "13px";
    lbl.style.fontWeight = "600";
    lbl.textContent = p.name;
    b.appendChild(sw);
    b.appendChild(lbl);
    b.addEventListener("click", () => {
      elTheme.value = p.themeMode;
      saveCfg({ themeMode: p.themeMode, sidebarWidth: 240, cornerRadius: 8, frameMargin: 6, tabHeight: 36 });
      elWidth.value = "240";
      elWidthVal.textContent = "240px";
      elRadius.value = "8";
      elRadiusVal.textContent = "8px";
    });
    presetsWrap.appendChild(b);
  }

  const wsListEl = document.getElementById("s-ws-list");
  function renderWorkspaces() {
    wsListEl.textContent = "";
    const list = loadWorkspaces();
    list.forEach((ws, idx) => {
      const row = document.createElement("div");
      row.className = "ws-item";

      const col = document.createElement("input");
      col.type = "color";
      col.value = ws.color || "#2b2a2a";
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
    const colors = ["#38bdf8", "#8b5cf6", "#10b981", "#f59e0b", "#f43f5e", "#2b2a2a"];
    const nextCol = colors[list.length % colors.length];
    list.push({
      id: "ws-" + Date.now(),
      name: `Espace ${list.length + 1}`,
      emoji: "",
      color: nextCol,
      gradient: false,
      color2: "#626262",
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
