// Onde Browser — Page Nouvel onglet minimaliste synchronisée en direct avec l'espace actif

(function () {
  const ENGINES = [
    { id: "google", name: "Google", url: "https://www.google.com/search?q=" },
    { id: "ddg", name: "DuckDuckGo", url: "https://duckduckgo.com/?q=" },
    { id: "qwant", name: "Qwant", url: "https://www.qwant.com/?q=" },
    { id: "wiki", name: "Wikipedia", url: "https://fr.wikipedia.org/w/index.php?search=" },
    { id: "yt", name: "YouTube", url: "https://www.youtube.com/results?search_query=" },
  ];

  // Synchroniser avec les préférences Onde (couleur de l'espace actif, fond du navigateur, mode épuré)
  function syncWithOndePrefs() {
    try {
      const Services = window.Services || globalThis.Services;
      if (!Services || !Services.prefs) return;

      let cfg = {};
      try {
        const rawCfg = Services.prefs.getStringPref("onde.styleConfig", "");
        if (rawCfg) cfg = JSON.parse(rawCfg);
      } catch {}

      // Thème
      let theme = cfg.themeMode || "dark";
      if (theme === "auto") {
        const h = new Date().getHours();
        theme = h >= 7 && h < 19 ? "light" : "dark";
      }
      document.documentElement.setAttribute("data-theme", theme);

      // Couleur de fond personnalisée du navigateur + intensité de la teinte
      const darkBg = cfg.customBgDark || "#13161c";
      const lightBg = cfg.customBgLight || "#f2f4f8";
      document.documentElement.style.setProperty("--bg-base", theme === "light" ? lightBg : darkBg);
      const tint = typeof cfg.bgTintStrength === "number" ? cfg.bgTintStrength : 8;
      document.documentElement.style.setProperty("--tint", `${tint}%`);

      // Couleur de l'espace actif
      let accent = "#38bdf8";
      try {
        const rawWs = Services.prefs.getStringPref("onde.workspaces", "");
        const activeId = Services.prefs.getStringPref("onde.activeWorkspace", "");
        if (rawWs) {
          const list = JSON.parse(rawWs);
          const ws = list.find((w) => w.id === activeId) || list[0];
          if (ws && ws.color) accent = ws.color;
        }
      } catch {}
      document.documentElement.style.setProperty("--accent", accent);

      // Contenu de la page Nouvel onglet : "search" (recherche + horloge), "clock" (horloge seule), "blank" (rien)
      const mode = cfg.newtabContent || "search";
      const hero = document.querySelector(".onde-hero");
      const searchSec = document.getElementById("onde-search-section");
      if (hero) hero.style.display = mode === "blank" ? "none" : "flex";
      if (searchSec) searchSec.hidden = mode !== "search";

      // Moteur de recherche par défaut choisi dans les Paramètres d'Onde
      if (cfg.defaultEngine && ENGINES.some((e) => e.id === cfg.defaultEngine)) {
        engineId = cfg.defaultEngine;
        renderEngineMenu();
      }
    } catch {}
  }

  // 1) Horloge & Date
  const clockEl = document.getElementById("onde-clock");
  const dateEl = document.getElementById("onde-date");

  function updateClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    clockEl.textContent = `${hh}:${mm}`;
    const dateStr = now.toLocaleDateString("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
    dateEl.textContent = dateStr.charAt(0).toUpperCase() + dateStr.slice(1);
  }
  updateClock();
  setInterval(updateClock, 15000);

  // 2) Recherche
  let engineId = localStorage.getItem("onde.searchEngine") || "google";
  const engineBtn = document.getElementById("onde-engine-btn");
  const engineLabel = document.getElementById("onde-engine-label");
  const engineMenu = document.getElementById("onde-engine-menu");
  const searchForm = document.getElementById("onde-search-form");
  const searchInput = document.getElementById("onde-search-input");

  function getEngine() {
    return ENGINES.find((e) => e.id === engineId) || ENGINES[0];
  }

  function renderEngineMenu() {
    if (!engineLabel || !engineMenu) return;
    engineLabel.textContent = getEngine().name;
    engineMenu.textContent = "";
    for (const eng of ENGINES) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "onde-engine-opt";
      btn.textContent = eng.name;
      btn.setAttribute("data-active", eng.id === engineId ? "true" : "false");
      btn.addEventListener("click", () => {
        engineId = eng.id;
        localStorage.setItem("onde.searchEngine", engineId);
        try {
          const Services = window.Services || globalThis.Services;
          if (Services && Services.prefs) {
            const raw = Services.prefs.getStringPref("onde.styleConfig", "{}");
            const cfg = JSON.parse(raw || "{}");
            cfg.defaultEngine = engineId;
            Services.prefs.setStringPref("onde.styleConfig", JSON.stringify(cfg));
          }
        } catch {}
        engineMenu.hidden = true;
        renderEngineMenu();
        searchInput.focus();
      });
      engineMenu.appendChild(btn);
    }
  }
  renderEngineMenu();
  syncWithOndePrefs();

  // Mettre à jour en direct quand l'utilisateur change d'espace ou de couleur
  try {
    const Services = window.Services || globalThis.Services;
    if (Services && Services.prefs) {
      const obs = { observe: () => syncWithOndePrefs() };
      Services.prefs.addObserver("onde.", obs);
      window.addEventListener("unload", () => {
        try { Services.prefs.removeObserver("onde.", obs); } catch {}
      });
    }
  } catch {}

  engineBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    engineMenu.hidden = !engineMenu.hidden;
  });

  document.addEventListener("click", () => {
    engineMenu.hidden = true;
  });

  function isLikelyUrl(q) {
    if (/^https?:\/\//i.test(q)) return true;
    return !/\s/.test(q) && /\.[a-z]{2,}$/i.test(q);
  }

  searchForm.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const q = searchInput.value.trim();
    if (!q) return;
    if (isLikelyUrl(q)) {
      window.location.href = /^https?:\/\//i.test(q) ? q : `https://${q}`;
    } else {
      window.location.href = getEngine().url + encodeURIComponent(q);
    }
  });

  const openSettingsBtn = document.getElementById("onde-open-settings");
  if (openSettingsBtn) {
    openSettingsBtn.addEventListener("click", () => {
      window.location.href = "chrome://onde/content/settings.html";
    });
  }
})();
