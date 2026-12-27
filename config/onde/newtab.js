// Onde Browser — Logique de la page de garde custom (newtab.html)

(function () {
  const ENGINES = [
    { id: "google", name: "Google", url: "https://www.google.com/search?q=" },
    { id: "ddg", name: "DuckDuckGo", url: "https://duckduckgo.com/?q=" },
    { id: "qwant", name: "Qwant", url: "https://www.qwant.com/?q=" },
    { id: "wiki", name: "Wikipedia", url: "https://fr.wikipedia.org/w/index.php?search=" },
    { id: "yt", name: "YouTube", url: "https://www.youtube.com/results?search_query=" },
  ];

  const DEFAULT_SHORTCUTS = [
    { name: "Wikipedia", url: "https://fr.wikipedia.org" },
    { name: "YouTube", url: "https://www.youtube.com" },
    { name: "GitHub", url: "https://github.com" },
  ];

  // 1) Horloge & Date en français
  const clockEl = document.getElementById("onde-clock");
  const dateEl = document.getElementById("onde-date");

  function updateClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    clockEl.textContent = `${hh}:${mm}`;
    const greeting = now.getHours() < 18 ? "Bonjour" : "Bonsoir";
    const dateStr = now.toLocaleDateString("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
    dateEl.textContent = `${greeting} · ${dateStr.charAt(0).toUpperCase() + dateStr.slice(1)}`;
  }
  updateClock();
  setInterval(updateClock, 15000);

  // 2) Moteur de recherche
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
        engineMenu.hidden = true;
        renderEngineMenu();
        searchInput.focus();
      });
      engineMenu.appendChild(btn);
    }
  }
  renderEngineMenu();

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

  // 3) Raccourcis personnalisables
  function loadShortcuts() {
    try {
      const raw = localStorage.getItem("onde.shortcuts");
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr;
      }
    } catch {}
    return DEFAULT_SHORTCUTS.slice();
  }

  let shortcuts = loadShortcuts();
  const grid = document.getElementById("onde-shortcuts-grid");
  const backdrop = document.getElementById("onde-sc-backdrop");
  const scForm = document.getElementById("onde-sc-form");
  const scName = document.getElementById("onde-sc-name");
  const scUrl = document.getElementById("onde-sc-url");
  const scCancel = document.getElementById("onde-sc-cancel");

  function saveShortcuts() {
    localStorage.setItem("onde.shortcuts", JSON.stringify(shortcuts));
  }

  function faviconUrl(url) {
    try {
      const u = new URL(url);
      return `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(u.hostname)}`;
    } catch {
      return "";
    }
  }

  function renderShortcuts() {
    grid.textContent = "";
    shortcuts.forEach((sc, idx) => {
      const a = document.createElement("a");
      a.className = "onde-sc-card";
      a.href = sc.url;

      const iconWrap = document.createElement("div");
      iconWrap.className = "onde-sc-icon";
      const img = document.createElement("img");
      img.src = faviconUrl(sc.url);
      img.alt = "";
      img.addEventListener("error", () => {
        img.remove();
        iconWrap.textContent = (sc.name || "?").charAt(0).toUpperCase();
      });
      iconWrap.appendChild(img);

      const title = document.createElement("span");
      title.className = "onde-sc-title";
      title.textContent = sc.name;

      const del = document.createElement("button");
      del.type = "button";
      del.className = "onde-sc-del";
      del.title = "Supprimer";
      del.textContent = "×";
      del.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        shortcuts.splice(idx, 1);
        saveShortcuts();
        renderShortcuts();
      });

      a.appendChild(iconWrap);
      a.appendChild(title);
      a.appendChild(del);
      grid.appendChild(a);
    });

    const addCard = document.createElement("button");
    addCard.type = "button";
    addCard.className = "onde-sc-card onde-sc-add";
    addCard.title = "Ajouter un raccourci";
    const plus = document.createElement("div");
    plus.className = "onde-sc-icon";
    plus.textContent = "+";
    const lbl = document.createElement("span");
    lbl.className = "onde-sc-title";
    lbl.textContent = "Ajouter";
    addCard.appendChild(plus);
    addCard.appendChild(lbl);
    addCard.addEventListener("click", () => {
      backdrop.hidden = false;
      scName.value = "";
      scUrl.value = "";
      scName.focus();
    });
    grid.appendChild(addCard);
  }
  renderShortcuts();

  scCancel.addEventListener("click", () => { backdrop.hidden = true; });
  backdrop.addEventListener("click", (ev) => { if (ev.target === backdrop) backdrop.hidden = true; });

  scForm.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const name = scName.value.trim();
    let url = scUrl.value.trim();
    if (!name || !url) return;
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
    shortcuts.push({ name, url });
    saveShortcuts();
    backdrop.hidden = true;
    renderShortcuts();
  });
})();
