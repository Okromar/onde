// Onde Browser v0.8.0 — Logique de la page d'accueil Zen classique

(function () {
  const ENGINES = {
    google: "https://www.google.com/search?q=",
    ddg: "https://duckduckgo.com/?q=",
    qwant: "https://www.qwant.com/?q=",
    wiki: "https://fr.wikipedia.org/w/index.php?search=",
    yt: "https://www.youtube.com/results?search_query=",
  };

  let engineId = "google";

  function syncWithOndePrefs() {
    try {
      const Services = window.Services || globalThis.Services;
      if (!Services || !Services.prefs) return;

      let cfg = {};
      try {
        const rawCfg = Services.prefs.getStringPref("onde.styleConfig", "");
        if (rawCfg) cfg = JSON.parse(rawCfg);
      } catch {}

      if (cfg.defaultEngine && ENGINES[cfg.defaultEngine]) {
        engineId = cfg.defaultEngine;
      } else {
        engineId = "google";
      }

      const mode = cfg.newtabContent || "search";
      const brand = document.getElementById("onde-brand");
      const searchSec = document.getElementById("onde-search-section");
      if (brand) brand.style.display = mode === "blank" ? "none" : "inline-flex";
      if (searchSec) searchSec.hidden = mode === "blank";
    } catch {}
  }

  syncWithOndePrefs();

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

  function isLikelyUrl(q) {
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(q)) return true;
    if (/^about:/i.test(q) || /^chrome:/i.test(q)) return true;
    return !/\s/.test(q) && /\.[a-z]{2,}(\/|$)/i.test(q);
  }

  const searchForm = document.getElementById("onde-search-form");
  const searchInput = document.getElementById("onde-search-input");

  if (searchForm && searchInput) {
    searchForm.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const q = searchInput.value.trim();
      if (!q) return;
      if (isLikelyUrl(q)) {
        window.location.href = /^[a-zA-Z][a-zA-Z0-9+.-]*:/i.test(q) ? q : `https://${q}`;
      } else {
        const base = ENGINES[engineId] || ENGINES.google;
        window.location.href = base + encodeURIComponent(q);
      }
    });
  }
})();
