// Onde Browser v0.9.0 — Logique de la page d'accueil « Brume & Marée » (Point 8)
// Options supportées en direct : couleurs des vagues (espace ou libre), nombre de couches (3..6),
// forme (Marée croisée, Crête, Houle), image personnelle, horloge, raccourcis, logo et recherche.

(function () {
  const Services = window.Services || globalThis.Services;
  const Icons = window.OndeIcons;
  const SVG_NS = "http://www.w3.org/2000/svg";

  const ENGINES = {
    google: "https://www.google.com/search?q=",
    ddg: "https://duckduckgo.com/?q=",
    qwant: "https://www.qwant.com/?q=",
    wiki: "https://fr.wikipedia.org/w/index.php?search=",
    yt: "https://www.youtube.com/results?search_query=",
  };

  let engineId = "google";

  function renderGoogleIcon() {
    const holder = document.getElementById("onde-engine-icon");
    if (!holder) return;
    holder.textContent = "";
    if (engineId === "google") {
      const svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("width", "20");
      svg.setAttribute("height", "20");
      svg.setAttribute("viewBox", "0 0 48 48");
      const paths = [
        ["#EA4335", "M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"],
        ["#4285F4", "M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"],
        ["#FBBC05", "M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"],
        ["#34A853", "M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"],
      ];
      for (const [fill, d] of paths) {
        const p = document.createElementNS(SVG_NS, "path");
        p.setAttribute("fill", fill);
        p.setAttribute("d", d);
        svg.appendChild(p);
      }
      holder.appendChild(svg);
    } else if (Icons) {
      holder.appendChild(Icons.svg("search", 18));
    }
  }

  // Génération originale des couches SVG « L'eau et l'onde » (3 à 6 couches, 3 formes)
  function buildWavesSvg(shape, count, isDark, hue, cScale) {
    const svg = document.getElementById("onde-waves-svg");
    if (!svg) return;
    svg.textContent = "";

    const layers = Math.max(3, Math.min(6, Number(count) || 4));

    for (let i = 0; i < layers; i++) {
      const t = i / Math.max(1, layers - 1); // 0 (haut) -> 1 (bas)
      const baseY = Math.round(310 + t * 320);
      let d = "";

      if (shape === "crest") {
        // Crête asymétrique ample vers 70 % de la largeur
        const peakY = Math.round(135 + t * 305);
        const rightY = Math.round(255 + t * 310);
        d = `M 0,${baseY} C 340,${baseY + 12} 635,${peakY} 840,${peakY} C 990,${peakY} 1100,${rightY} 1200,${rightY} L 1200,800 L 0,800 Z`;
      } else if (shape === "swell") {
        // Houle calme parallèle à larges périodes
        const amp = 48 - i * 5;
        const phase = i % 2 === 0 ? 1 : -1;
        d = `M 0,${baseY} C 300,${baseY - amp * phase} 600,${baseY + amp * phase} 900,${baseY - amp * phase * 0.8} C 1060,${baseY - amp * phase * 0.4} 1140,${baseY} 1200,${baseY + 14} L 1200,800 L 0,800 Z`;
      } else {
        // "tide" (défaut Direction 3 — Marée croisée en lavis translucides)
        if (i % 2 === 0) {
          d = `M 0,${baseY - 35} C 290,${baseY - 115} 580,${baseY + 95} 890,${baseY + 15} C 1045,${baseY - 25} 1135,${baseY - 65} 1200,${baseY - 82} L 1200,800 L 0,800 Z`;
        } else {
          d = `M 0,${baseY + 25} C 235,${baseY + 80} 510,${baseY - 95} 830,${baseY - 60} C 1015,${baseY - 40} 1120,${baseY + 20} 1200,${baseY + 48} L 1200,800 L 0,800 Z`;
        }
      }

      const L = isDark
        ? (0.34 - t * 0.19).toFixed(3)
        : (0.80 - t * 0.36).toFixed(3);
      const C = ((isDark ? 0.052 : 0.068) * cScale).toFixed(3);
      const alpha = shape === "tide" ? (0.34 + t * 0.34).toFixed(2) : "0.88";

      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", d);
      path.setAttribute("fill", `oklch(${L} ${C} ${hue} / ${alpha})`);
      svg.appendChild(path);
    }
  }

  function loadShortcutsList() {
    try {
      const raw = Services?.prefs?.getStringPref("onde.homeShortcuts", "") || "";
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr;
      }
    } catch {}
    return [];
  }

  function saveShortcutsList(arr) {
    try {
      Services?.prefs?.setStringPref("onde.homeShortcuts", JSON.stringify(arr));
    } catch {}
  }

  function renderShortcuts() {
    const row = document.getElementById("onde-shortcuts-row");
    if (!row) return;
    row.textContent = "";

    const list = loadShortcutsList();
    list.forEach((item, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "onde-pebble";
      if (Icons) btn.appendChild(Icons.favicon(item.url));
      const lbl = document.createElement("span");
      lbl.textContent = item.title;
      btn.appendChild(lbl);

      const del = document.createElement("span");
      del.className = "onde-pebble-del";
      del.textContent = "✕";
      del.title = "Retirer ce raccourci";
      del.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const next = loadShortcutsList();
        next.splice(idx, 1);
        saveShortcutsList(next);
        renderShortcuts();
      });
      btn.appendChild(del);

      btn.addEventListener("click", () => { window.location.href = item.url; });
      row.appendChild(btn);
    });

    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "onde-pebble";
    addBtn.title = "Ajouter un raccourci";
    if (Icons) addBtn.appendChild(Icons.svg("plus", 14));
    const addTxt = document.createElement("span");
    addTxt.textContent = list.length === 0 ? "Ajouter un raccourci" : "Ajouter";
    addBtn.appendChild(addTxt);
    addBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const pop = document.getElementById("onde-add-sc-popover");
      pop.hidden = !pop.hidden;
      if (!pop.hidden) document.getElementById("onde-sc-title").focus();
    });
    row.appendChild(addBtn);
  }

  function updateClock() {
    const timeEl = document.getElementById("onde-clock-time");
    const dateEl = document.getElementById("onde-clock-date");
    if (!timeEl || !dateEl) return;
    const now = new Date();
    timeEl.textContent = now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    const ds = now.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
    dateEl.textContent = ds.charAt(0).toUpperCase() + ds.slice(1);
  }

  function syncWithPrefs() {
    let cfg = {};
    let wsColor = "#0d9488";

    try {
      if (Services && Services.prefs) {
        const rawCfg = Services.prefs.getStringPref("onde.styleConfig", "");
        if (rawCfg) cfg = JSON.parse(rawCfg);

        const rawWs = Services.prefs.getStringPref("onde.workspaces", "");
        const activeId = Services.prefs.getStringPref("onde.activeWorkspace", "");
        if (rawWs) {
          const wsList = JSON.parse(rawWs);
          const activeWs = wsList.find((w) => w.id === activeId) || wsList[0];
          if (activeWs && activeWs.color) wsColor = activeWs.color;
        }
      }
    } catch {}

    let theme = cfg.themeMode || "light";
    if (theme === "auto") {
      const h = new Date().getHours();
      theme = h >= 7 && h < 19 ? "light" : "dark";
    }
    const isDark = theme === "dark";
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.setAttribute("data-animate-waves", cfg.animateWaves ? "true" : "false");

    const baseHex = cfg.accentOverride || wsColor;
    const spaceOk = Icons ? Icons.hexToOklchHue(baseHex) : { h: 185, cScale: 1 };
    const waveHex = cfg.waveColorMode === "custom" && cfg.waveCustomColor ? cfg.waveCustomColor : baseHex;
    const waveOk = Icons ? Icons.hexToOklchHue(waveHex) : spaceOk;

    document.documentElement.style.setProperty("--space-h", String(spaceOk.h));
    document.documentElement.style.setProperty("--space-c", String(spaceOk.cScale));
    document.documentElement.style.setProperty("--wave-h", String(waveOk.h));
    document.documentElement.style.setProperty("--wave-c", String(waveOk.cScale));

    // Image personnelle vs Vagues SVG
    const wp = document.getElementById("onde-wallpaper");
    const svg = document.getElementById("onde-waves-svg");
    const bgImg = (cfg.newtabBgImage || "").trim();
    if (bgImg) {
      wp.style.backgroundImage = `url("${bgImg.replace(/"/g, "")}")`;
      wp.hidden = false;
      svg.style.display = "none";
      document.documentElement.setAttribute("data-has-wallpaper", "true");
    } else {
      wp.hidden = true;
      svg.style.display = "block";
      document.documentElement.removeAttribute("data-has-wallpaper");
      buildWavesSvg(cfg.waveShape || "tide", cfg.waveLayers || 4, isDark, waveOk.h, waveOk.cScale);
    }

    // Affichage optionnel : Horloge, Logo, Recherche, Raccourcis
    document.getElementById("onde-clock-block").hidden = !cfg.showClock;
    document.getElementById("onde-brand-block").hidden = cfg.showLogo === false;
    document.getElementById("onde-search-block").hidden = cfg.showSearch === false;
    document.getElementById("onde-shortcuts-block").hidden = cfg.showShortcuts === false;

    engineId = ENGINES[cfg.defaultEngine] ? cfg.defaultEngine : "google";
    renderGoogleIcon();
    updateClock();
    renderShortcuts();
  }

  syncWithPrefs();
  setInterval(updateClock, 15000);

  try {
    if (Services && Services.prefs) {
      const obs = { observe: () => syncWithPrefs() };
      Services.prefs.addObserver("onde.", obs);
      window.addEventListener("unload", () => {
        try { Services.prefs.removeObserver("onde.", obs); } catch {}
      });
    }
  } catch {}

  function isLikelyUrl(q) {
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(q)) return true;
    if (/^(about|chrome):/i.test(q)) return true;
    return !/\s/.test(q) && /\.[a-z]{2,}(\/|$)/i.test(q);
  }

  document.getElementById("onde-search-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const q = document.getElementById("onde-search-input").value.trim();
    if (!q) return;
    if (isLikelyUrl(q)) {
      window.location.href = /^[a-zA-Z][a-zA-Z0-9+.-]*:/i.test(q) ? q : `https://${q}`;
    } else {
      window.location.href = (ENGINES[engineId] || ENGINES.google) + encodeURIComponent(q);
    }
  });

  const scPop = document.getElementById("onde-add-sc-popover");
  document.getElementById("onde-sc-cancel").addEventListener("click", () => { scPop.hidden = true; });
  scPop.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const t = document.getElementById("onde-sc-title").value.trim();
    let u = document.getElementById("onde-sc-url").value.trim();
    if (!t || !u) return;
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/i.test(u)) u = `https://${u}`;
    const list = loadShortcutsList();
    list.push({ title: t, url: u });
    saveShortcutsList(list);
    document.getElementById("onde-sc-title").value = "";
    document.getElementById("onde-sc-url").value = "";
    scPop.hidden = true;
    renderShortcuts();
  });
})();
