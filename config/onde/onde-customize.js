// Onde Browser v0.9.0 — Gestionnaire global de thème OKLCH « Brume & Marée »,
// typographie, densité, rayons imbriqués, raccourcis clavier et veille d'onglets.

(function initOndeCustomizer(win) {
  if (!win || win.OndeCustomizer) return;

  const doc = win.document;
  const root = doc.documentElement;
  if (!root || root.getAttribute("windowtype") !== "navigator:browser") return;

  const Services = win.Services || globalThis.Services;

  const DEFAULT_CONFIG = {
    themeMode: "light",         // "light" (Brume d'Aube) | "dark" (Marée de Nuit) | "auto"
    accentOverride: "",         // "" = suit l'espace actif en OKLCH, ou "#rrggbb"
    fontFamily: "system",       // "system" | "humanist" | "mono" | "serif"
    fontSize: 13,               // 12..15 px
    density: "normal",          // "compact" | "normal" | "airy"
    tabStyle: "pebble",         // "pebble" | "pill" | "accent-bar" | "minimal"
    urlbarStyle: "pill",        // "pill" | "soft" | "flat"
    cornerRadius: 20,           // --r-outer (8..24 px -> --r-panel calculé par R_ext - marge)
    frameMargin: 8,             // --frame-gap (4 | 8 | 12 | 16 px)
    sidebarPosition: "left",    // "left" | "right"
    sidebarWidth: 240,          // 200..320 px
    sidebarOpacity: 100,        // 70..100 %
    chromeGradient: false,      // reflet subtil de marée sur le chrome
    animations: true,
    animSpeed: "normal",        // "normal" | "fast" | "off"
    defaultEngine: "google",
    // Options Page d'accueil (Point 8)
    waveColorMode: "space",     // "space" | "custom"
    waveCustomColor: "#0d9488",
    waveLayers: 4,              // 3..6
    waveShape: "tide",          // "tide" (Marée croisée) | "crest" (Crête) | "swell" (Houle)
    animateWaves: false,        // léger mouvement de houle calme sur l'accueil
    newtabBgImage: "",          // URL ou data:image personnelle
    showLogo: true,
    showSearch: true,
    showClock: false,
    showShortcuts: true,
    // Performances
    tabSleepEnabled: false,
    tabSleepMinutes: 30,
    // Mini-lecteur média en barre latérale (v0.9.2)
    mediaBarEnabled: true,
    mediaBarPosition: "bottom", // "bottom" (au-dessus des espaces) | "top" (sous les épinglés)
    mediaBarStyle: "full",      // "full" (titre + artiste + contrôles) | "compact" (contrôles seuls)
    mediaBarNotes: true,        // notes de musique animées au-dessus de l'icône
    mediaBarAutoHidePaused: false,
    // Écran partagé façon Bureau & Recherche rapide (v0.9.2)
    defaultSplitPreset: "2-cols", // "2-cols" | "2-rows" | "2-focus" | "3-cols" | "3-main-left" | "4-grid"
    paletteOpenMode: "smart",     // "smart" (onglet actuel par défaut / réutilise nouvel onglet vide) | "current" (toujours onglet actuel) | "newtab"
    paletteShowPinned: true,      // affiche les sites épinglés sous le champ de recherche
    urlbarOpensPalette: false,    // optionnel : clic barre d'adresse ouvre la palette rapide
  };

  const DEFAULT_SHORTCUTS = {
    paletteQuick: "Ctrl+K",
    paletteNewTab: "Ctrl+T",
    paletteAddress: "Ctrl+L",
    library: "Ctrl+H",
    graph: "Ctrl+Shift+H",
    compact: "Ctrl+Alt+C",
    split: "Ctrl+Alt+S",
    toolbarCustomize: "Ctrl+Alt+T",
  };

  const FONT_MAP = {
    system: '"Segoe UI Variable", "Segoe UI", system-ui, -apple-system, sans-serif',
    humanist: 'Calibri, "Gill Sans", "Segoe UI", sans-serif',
    mono: '"Cascadia Code", "JetBrains Mono", Consolas, monospace',
    serif: 'Georgia, "Cambria", serif',
  };

  function loadConfig() {
    try {
      const raw = Services.prefs.getStringPref("onde.styleConfig", "");
      if (raw) return Object.assign({}, DEFAULT_CONFIG, JSON.parse(raw));
    } catch {}
    return Object.assign({}, DEFAULT_CONFIG);
  }

  function loadShortcuts() {
    try {
      const raw = Services.prefs.getStringPref("onde.shortcuts", "");
      if (raw) return Object.assign({}, DEFAULT_SHORTCUTS, JSON.parse(raw));
    } catch {}
    return Object.assign({}, DEFAULT_SHORTCUTS);
  }

  let config = loadConfig();
  let shortcuts = loadShortcuts();

  function saveConfig(patch = {}) {
    config = Object.assign({}, config, patch);
    try {
      Services.prefs.setStringPref("onde.styleConfig", JSON.stringify(config));
    } catch {}
    applyConfig();
  }

  function saveShortcuts(patch = {}) {
    shortcuts = Object.assign({}, shortcuts, patch);
    try {
      Services.prefs.setStringPref("onde.shortcuts", JSON.stringify(shortcuts));
    } catch {}
  }

  function resetAll() {
    config = Object.assign({}, DEFAULT_CONFIG);
    shortcuts = Object.assign({}, DEFAULT_SHORTCUTS);
    try {
      Services.prefs.setStringPref("onde.styleConfig", JSON.stringify(config));
      Services.prefs.setStringPref("onde.shortcuts", JSON.stringify(shortcuts));
    } catch {}
    applyConfig();
  }

  function resolveTheme(mode) {
    if (mode === "dark") return "dark";
    if (mode === "light") return "light";
    const hour = new Date().getHours();
    return hour >= 7 && hour < 19 ? "light" : "dark";
  }

  function applyConfig() {
    const resolvedTheme = resolveTheme(config.themeMode);
    root.setAttribute("onde-theme", resolvedTheme);
    root.setAttribute("onde-density", config.density || "normal");
    root.setAttribute("onde-sidebar-pos", config.sidebarPosition || "left");
    root.setAttribute("onde-tab-style", config.tabStyle || "pebble");
    root.setAttribute("onde-urlbar-style", config.urlbarStyle || "pill");
    root.setAttribute("onde-chrome-gradient", config.chromeGradient ? "true" : "false");
    root.setAttribute("onde-media-enabled", config.mediaBarEnabled !== false ? "true" : "false");
    root.setAttribute("onde-media-pos", config.mediaBarPosition || "bottom");
    root.setAttribute("onde-media-style", config.mediaBarStyle || "full");
    root.setAttribute("onde-media-notes", config.mediaBarNotes !== false ? "true" : "false");
    root.setAttribute("onde-media-autohide", config.mediaBarAutoHidePaused ? "true" : "false");

    const noAnim = config.animations === false || config.animSpeed === "off";
    root.setAttribute("onde-no-anim", noAnim ? "true" : "false");
    root.setAttribute("onde-anim-speed", config.animSpeed === "fast" ? "fast" : "normal");

    const validGap = [4, 8, 12, 16].includes(Number(config.frameMargin)) ? Number(config.frameMargin) : 8;
    const outerR = Math.max(8, Math.min(24, Number(config.cornerRadius) || 20));
    const sbW = Math.max(200, Math.min(320, Number(config.sidebarWidth) || 240));
    const sbAlpha = Math.max(70, Math.min(100, Number(config.sidebarOpacity) || 100));
    const fsBody = Math.max(12, Math.min(15, Number(config.fontSize) || 13));

    root.style.setProperty("--sidebar-w", `${sbW}px`);
    root.style.setProperty("--r-outer", `${outerR}px`);
    root.style.setProperty("--frame-gap", `${validGap}px`);
    root.style.setProperty("--onde-sb-alpha", `${sbAlpha}%`);
    root.style.setProperty("--fs-body", `${fsBody}px`);
    root.style.setProperty("--onde-font-family", FONT_MAP[config.fontFamily] || FONT_MAP.system);

    if (config.accentOverride && win.OndeIcons) {
      const { h, cScale } = win.OndeIcons.hexToOklchHue(config.accentOverride);
      root.style.setProperty("--space-h", String(h));
      root.style.setProperty("--space-c", String(cScale));
    } else if (win.OndeUI && win.OndeUI.reapplyWorkspaceHue) {
      win.OndeUI.reapplyWorkspaceHue();
    }

    if (win.OndeUI && win.OndeUI.refreshMediaBar) {
      win.OndeUI.refreshMediaBar();
    }

    try {
      Services.prefs.setIntPref(
        "layout.css.prefers-color-scheme.content-override",
        resolvedTheme === "dark" ? 0 : 1
      );
    } catch {}
  }

  function startBackgroundTimers() {
    if (win.__ondeTimersStarted) return;
    win.__ondeTimersStarted = true;

    win.setInterval(() => {
      if (config.themeMode === "auto") applyConfig();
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

  function open() {
    if (win.OndeUI && win.OndeUI.openSettings) win.OndeUI.openSettings();
  }

  function toggleThemeQuick() {
    const cur = resolveTheme(config.themeMode);
    saveConfig({ themeMode: cur === "dark" ? "light" : "dark" });
  }

  win.OndeCustomizer = {
    DEFAULT_CONFIG,
    DEFAULT_SHORTCUTS,
    open,
    close: () => {},
    isOpen: () => false,
    applyConfig,
    reloadAndApply: () => {
      config = loadConfig();
      shortcuts = loadShortcuts();
      applyConfig();
    },
    saveConfig,
    saveShortcuts,
    resetAll,
    toggleThemeQuick,
    getConfig: () => Object.assign({}, config),
    getShortcuts: () => Object.assign({}, shortcuts),
    resolveTheme: () => resolveTheme(config.themeMode),
  };

  startBackgroundTimers();
})(this);
