// Onde Browser v0.9.0 — Contrôleur de la Bibliothèque (Ctrl+H)
// Sections : Téléchargements, Médias, Espaces (colonnes côte à côte + glisser-déposer),
// Historique (groupé par date + vrais favicons couleur + suppression au survol + clic milieu + Graphe secondaire),
// et Apparence.

(function () {
  const Services = window.Services || globalThis.Services;
  const Icons = window.OndeIcons;

  function getBrowserWin() {
    try {
      return Services?.wm?.getMostRecentWindow("navigator:browser") || null;
    } catch {
      return null;
    }
  }

  function syncThemeWithBrowser() {
    try {
      const bwin = getBrowserWin();
      let theme = "light";
      let hue = 185;
      let cScale = 1;

      if (bwin && bwin.OndeCustomizer) {
        theme = bwin.OndeCustomizer.resolveTheme();
        const cfg = bwin.OndeCustomizer.getConfig();
        const ws = bwin.OndeUI ? bwin.OndeUI.getActiveWorkspace() : null;
        const hex = cfg.accentOverride || (ws && ws.color) || "#0d9488";
        if (Icons) {
          const ok = Icons.hexToOklchHue(hex);
          hue = ok.h;
          cScale = ok.cScale;
        }
      }
      document.documentElement.setAttribute("data-theme", theme);
      document.documentElement.style.setProperty("--space-h", String(hue));
      document.documentElement.style.setProperty("--space-c", String(cScale));
    } catch {}
  }

  // Hydrater les icônes SVG Onde statiques
  if (Icons) {
    const brandIc = document.getElementById("lib-brand-icon");
    if (brandIc) brandIc.appendChild(Icons.svg("onde", 18));
    document.querySelectorAll(".lib-icon[data-icon]").forEach((holder) => {
      holder.appendChild(Icons.svg(holder.dataset.icon, 16));
    });
  }

  syncThemeWithBrowser();
  try {
    if (Services && Services.prefs) {
      const obs = { observe: () => syncThemeWithBrowser() };
      Services.prefs.addObserver("onde.", obs);
      window.addEventListener("unload", () => {
        try { Services.prefs.removeObserver("onde.", obs); } catch {}
      });
    }
  } catch {}

  let activeSection = (window.location.hash || "#history").replace(/^#/, "") || "history";
  if (!["downloads", "media", "spaces", "history", "appearance"].includes(activeSection)) {
    activeSection = "history";
  }

  let historyViewMode = "list"; // "list" | "graph"
  let historyDays = 7;          // 1 | 7 | 30 | 0
  let mediaFilter = "all";      // "all" | "tabs" | "video"
  let searchQuery = "";

  const SECTION_TITLES = {
    downloads: "Téléchargements",
    media: "Médias",
    spaces: "Espaces de travail",
    history: "Historique",
    appearance: "Apparence",
  };

  function el(tag, attrs = {}) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "textContent") node.textContent = v;
      else node.setAttribute(k, v);
    }
    return node;
  }

  function makeEmptyState(iconName, title, desc, actionLabel = "", onAction = null) {
    const box = el("div", { class: "empty-state" });
    if (Icons) box.appendChild(Icons.svg(iconName, 36));
    box.appendChild(el("div", { class: "empty-title", textContent: title }));
    box.appendChild(el("p", { class: "empty-desc", textContent: desc }));
    if (actionLabel && onAction) {
      const btn = el("button", { type: "button", class: "lib-btn lib-btn-primary", textContent: actionLabel });
      btn.addEventListener("click", onAction);
      box.appendChild(btn);
    }
    return box;
  }

  function openUrl(url, inNewTab = false) {
    const bwin = getBrowserWin();
    if (bwin && bwin.gBrowser && url) {
      if (inNewTab) {
        const t = bwin.gBrowser.addTrustedTab(url);
        t.dataset.ondeWorkspace = bwin.OndeUI ? bwin.OndeUI.getActiveWorkspaceId() : "principal";
      } else {
        window.location.href = url;
      }
    } else if (url) {
      window.location.href = url;
    }
  }

  // ========================================================================
  // 1. HISTORIQUE REFAIT ENTIÈREMENT (Point 7 — groupé par date + vrais favicons)
  // ========================================================================
  function queryGeckoHistory(daysBack = 7, maxResults = 350) {
    const entries = [];
    try {
      const historySvc = Cc["@mozilla.org/browser/nav-history-service;1"].getService(Ci.nsINavHistoryService);
      const query = historySvc.getNewQuery();
      const options = historySvc.getNewQueryOptions();
      options.sortingMode = options.SORT_BY_DATE_DESCENDING;
      options.resultType = options.RESULTS_AS_VISIT;
      options.maxResults = maxResults;
      if (daysBack > 0) {
        const nowUs = Date.now() * 1000;
        query.beginTimeReference = query.TIME_RELATIVE_EPOCH;
        query.beginTime = nowUs - daysBack * 24 * 3600 * 1000 * 1000;
      }
      const result = historySvc.executeQuery(query, options);
      const root = result.root;
      root.containerOpen = true;
      for (let i = 0; i < root.childCount; i++) {
        const node = root.getChild(i);
        if (!node.uri || node.uri.startsWith("about:") || node.uri.startsWith("chrome:") || node.uri.startsWith("moz-extension:")) {
          continue;
        }
        let host = "";
        try { host = new URL(node.uri).hostname.replace(/^www\./, ""); } catch {}
        entries.push({
          title: node.title || host || node.uri,
          url: node.uri,
          cleanUrl: node.uri.replace(/^https?:\/\/(www\.)?/, ""),
          host: host || "web",
          timeMs: Math.floor((node.time || 0) / 1000),
          iconUrl: node.icon || "",
        });
      }
      root.containerOpen = false;
    } catch (err) {
      console.error("[Onde Library] Erreur lecture historique:", err);
    }
    return entries;
  }

  function formatDateBucket(timeMs) {
    const d = new Date(timeMs);
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startYesterday = startToday - 86400000;
    const itemDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

    const fullDate = d.toLocaleDateString("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
    const capDate = fullDate.charAt(0).toUpperCase() + fullDate.slice(1);

    if (itemDay >= startToday) return `Aujourd'hui — ${capDate}`;
    if (itemDay >= startYesterday) return `Hier — ${capDate}`;
    return capDate;
  }

  function formatHourMinute(timeMs) {
    if (!timeMs) return "";
    return new Date(timeMs).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  }

  async function removeHistoryUrl(url) {
    try {
      const { PlacesUtils } = ChromeUtils.importESModule("resource://gre/modules/PlacesUtils.sys.mjs");
      await PlacesUtils.history.remove(url);
    } catch {}
  }

  function renderHistoryList(container) {
    const q = searchQuery.trim().toLowerCase();
    const entries = queryGeckoHistory(historyDays, 400).filter(
      (e) => !q || e.title.toLowerCase().includes(q) || e.url.toLowerCase().includes(q)
    );

    if (entries.length === 0) {
      container.appendChild(
        makeEmptyState(
          "history",
          "L'eau est calme — aucune visite enregistrée",
          q
            ? "Aucune page de votre historique ne correspond à cette recherche."
            : "Les pages que vous consultez apparaîtront ici, groupées jour par jour avec leurs icônes en couleur."
        )
      );
      return;
    }

    // Grouper par date (Aujourd'hui, Hier, puis dates) et dédupliquer les visites consécutives du même jour
    const byDay = new Map();
    for (const item of entries) {
      const bucket = formatDateBucket(item.timeMs);
      if (!byDay.has(bucket)) byDay.set(bucket, []);
      const dayList = byDay.get(bucket);
      if (!dayList.some((existing) => existing.url === item.url)) {
        dayList.push(item);
      }
    }

    for (const [dayLabel, items] of byDay.entries()) {
      const card = el("div", { class: "day-card" });
      card.appendChild(el("div", { class: "day-heading", textContent: dayLabel }));

      for (const entry of items) {
        const row = el("div", { class: "hist-row", title: `${entry.url}\n(Clic : ouvrir · Clic milieu : nouvel onglet)` });
        if (Icons) row.appendChild(Icons.favicon(entry.url, entry.iconUrl));

        const lines = el("div", { class: "hist-lines" });
        lines.appendChild(el("div", { class: "hist-title", textContent: entry.title }));
        lines.appendChild(el("div", { class: "hist-url", textContent: entry.cleanUrl }));
        row.appendChild(lines);

        row.appendChild(el("span", { class: "hist-time", textContent: formatHourMinute(entry.timeMs) }));

        const delBtn = el("button", { type: "button", class: "hist-del-btn", title: "Supprimer cette entrée" });
        if (Icons) delBtn.appendChild(Icons.svg("close", 14));
        else delBtn.textContent = "✕";

        delBtn.addEventListener("click", async (ev) => {
          ev.stopPropagation();
          await removeHistoryUrl(entry.url);
          row.remove();
          if (!card.querySelector(".hist-row")) card.remove();
          if (!container.querySelector(".day-card")) renderCurrentSection();
        });
        row.appendChild(delBtn);

        row.addEventListener("click", () => openUrl(entry.url, false));
        row.addEventListener("auxclick", (ev) => {
          if (ev.button === 1) {
            ev.preventDefault();
            openUrl(entry.url, true);
          }
        });

        card.appendChild(row);
      }

      container.appendChild(card);
    }
  }

  function renderHistoryGraph(container) {
    const q = searchQuery.trim().toLowerCase();
    const entries = queryGeckoHistory(historyDays, 200).filter(
      (e) => !q || e.title.toLowerCase().includes(q) || e.url.toLowerCase().includes(q)
    );

    if (entries.length === 0) {
      container.appendChild(
        makeEmptyState("graph", "Aucun nœud à afficher", "Naviguez sur quelques sites pour voir se former le graphe d'historique.")
      );
      return;
    }

    const box = el("div", { class: "graph-box" });
    const canvas = el("canvas");
    const tip = el("div", { class: "graph-tip" });
    box.appendChild(canvas);
    box.appendChild(tip);
    container.appendChild(box);

    const byHost = new Map();
    for (const item of entries) {
      if (!byHost.has(item.host)) byHost.set(item.host, []);
      if (!byHost.get(item.host).some((p) => p.url === item.url)) {
        byHost.get(item.host).push(item);
      }
    }

    const palette = ["#0d9488", "#0284c7", "#2563eb", "#059669", "#d97706", "#e11d48", "#4f46e5"];
    const nodes = [{ x: 0, y: 0, r: 11, label: "Historique Onde", type: "root", color: "#0d9488" }];
    const edges = [];
    const hosts = Array.from(byHost.entries()).slice(0, 22);

    hosts.forEach(([host, pages], idx) => {
      const angle = (idx / Math.max(1, hosts.length)) * Math.PI * 2;
      const dist = 125 + (idx % 3) * 36;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist;
      const col = palette[idx % palette.length];
      const dNode = { x: dx, y: dy, r: 7.5, label: `${host} (${pages.length})`, type: "domain", color: col };
      nodes.push(dNode);
      edges.push([nodes[0], dNode]);

      pages.slice(0, 8).forEach((p, pIdx) => {
        const subA = angle - 0.35 + (pIdx / Math.max(1, pages.length)) * 0.7;
        const pNode = {
          x: dx + Math.cos(subA) * (50 + (pIdx % 2) * 20),
          y: dy + Math.sin(subA) * (50 + (pIdx % 2) * 20),
          r: 4.5,
          label: p.title,
          url: p.url,
          type: "page",
          color: col,
        };
        nodes.push(pNode);
        edges.push([dNode, pNode]);
      });
    });

    let zoom = 1;
    let panX = 0;
    let panY = 0;
    let hovered = null;
    let dragging = false;
    let moved = false;
    let lx = 0;
    let ly = 0;

    const draw = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(320, Math.floor(r.width));
      const h = Math.max(320, Math.floor(r.height));
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const dark = document.documentElement.getAttribute("data-theme") === "dark";
      ctx.save();
      ctx.translate(w / 2 + panX, h / 2 + panY);
      ctx.scale(zoom, zoom);

      for (const [a, b] of edges) {
        const hi = hovered && (a === hovered || b === hovered);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = hi ? hovered.color : (dark ? "rgba(255,255,255,0.14)" : "rgba(15,23,42,0.13)");
        ctx.lineWidth = (hi ? 1.8 : 1) / zoom;
        ctx.stroke();
      }

      for (const n of nodes) {
        const hi = n === hovered;
        ctx.beginPath();
        ctx.arc(n.x, n.y, hi ? n.r * 1.4 : n.r, 0, Math.PI * 2);
        ctx.fillStyle = n.color;
        ctx.fill();

        if (n.type !== "page" || zoom > 1.3) {
          ctx.font = '12px "Segoe UI Variable", system-ui, sans-serif';
          ctx.fillStyle = dark ? "#e2e8f0" : "#1e293b";
          ctx.fillText(n.label.slice(0, 26), n.x + n.r + 5, n.y + 4);
        }
      }
      ctx.restore();

      if (hovered) {
        const sx = w / 2 + panX + hovered.x * zoom;
        const sy = h / 2 + panY + hovered.y * zoom;
        tip.textContent = hovered.label;
        tip.style.left = `${Math.min(w - 220, Math.max(12, Math.round(sx + 12)))}px`;
        tip.style.top = `${Math.max(12, Math.round(sy - 32))}px`;
        tip.style.display = "block";
      } else {
        tip.style.display = "none";
      }
    };

    const hitTest = (cx, cy) => {
      const r = canvas.getBoundingClientRect();
      const wx = (cx - r.left - r.width / 2 - panX) / zoom;
      const wy = (cy - r.top - r.height / 2 - panY) / zoom;
      for (let i = nodes.length - 1; i >= 0; i--) {
        const n = nodes[i];
        const rad = Math.max(10 / zoom, n.r + 4);
        if ((wx - n.x) ** 2 + (wy - n.y) ** 2 <= rad * rad) return n;
      }
      return null;
    };

    canvas.addEventListener("wheel", (ev) => {
      ev.preventDefault();
      zoom = Math.max(0.45, Math.min(3.2, zoom * (ev.deltaY < 0 ? 1.12 : 0.89)));
      draw();
    }, { passive: false });

    canvas.addEventListener("mousedown", (ev) => {
      if (ev.button !== 0) return;
      dragging = true;
      moved = false;
      lx = ev.clientX;
      ly = ev.clientY;
    });

    window.addEventListener("mousemove", (ev) => {
      if (dragging) {
        const dx = ev.clientX - lx;
        const dy = ev.clientY - ly;
        if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
        panX += dx;
        panY += dy;
        lx = ev.clientX;
        ly = ev.clientY;
        draw();
      } else {
        const h = hitTest(ev.clientX, ev.clientY);
        if (h !== hovered) {
          hovered = h;
          canvas.style.cursor = h && h.url ? "pointer" : "grab";
          draw();
        }
      }
    });

    window.addEventListener("mouseup", () => { dragging = false; });
    canvas.addEventListener("click", (ev) => {
      if (moved) return;
      const h = hitTest(ev.clientX, ev.clientY);
      if (h && h.url) openUrl(h.url, false);
    });
    canvas.addEventListener("auxclick", (ev) => {
      if (ev.button !== 1) return;
      const h = hitTest(ev.clientX, ev.clientY);
      if (h && h.url) openUrl(h.url, true);
    });

    requestAnimationFrame(draw);
  }

  // ========================================================================
  // 2. ESPACES EN COLONNES CÔTE À CÔTE + GLISSER-DÉPOSER (Point 5 / image 5)
  // ========================================================================
  let draggedTabRef = null;
  let draggedColWsId = "";

  function renderSpacesBoard(container) {
    const bwin = getBrowserWin();
    const ui = bwin?.OndeUI;
    if (!ui) {
      container.appendChild(makeEmptyState("spaces", "Espaces indisponibles", "Ouvrez cette page dans une fenêtre Onde."));
      return;
    }

    const workspaces = ui.getWorkspaces();
    const activeId = ui.getActiveWorkspaceId();
    const board = el("div", { class: "spaces-board" });

    workspaces.forEach((ws) => {
      const { h } = Icons ? Icons.hexToOklchHue(ws.color || "#0d9488") : { h: 185 };
      const col = el("div", {
        class: "space-col",
        "data-active": ws.id === activeId ? "true" : "false",
      });
      col.style.setProperty("--col-h", String(h));

      // En-tête de colonne (glissable pour réorganiser les colonnes)
      const hdr = el("div", {
        class: "space-col-header",
        draggable: "true",
        title: "Glisser l'en-tête pour réorganiser les colonnes",
      });
      hdr.addEventListener("dragstart", () => {
        draggedColWsId = ws.id;
        draggedTabRef = null;
      });

      const iconBtn = el("button", {
        type: "button",
        class: "lib-btn",
        style: "width:30px;height:30px;padding:0;justify-content:center;background:transparent;",
        title: "Changer l'icône de l'espace",
      });
      if (Icons) iconBtn.appendChild(Icons.svg(ws.icon || "onde", 16));
      iconBtn.addEventListener("click", () => {
        const cycle = ["onde", "compass", "droplet", "sun", "moon", "folder"];
        const nextIc = cycle[(cycle.indexOf(ws.icon || "onde") + 1) % cycle.length];
        ui.updateWorkspaceById(ws.id, { icon: nextIc });
        renderCurrentSection();
      });

      const nameIn = el("input", {
        type: "text",
        class: "space-name-input",
        value: ws.name,
      });
      nameIn.addEventListener("change", () => {
        if (!nameIn.value.trim()) return;
        ui.updateWorkspaceById(ws.id, { name: nameIn.value.trim() });
      });

      const colorIn = el("input", {
        type: "color",
        class: "space-color-dot",
        value: ws.color || "#0d9488",
        title: "Couleur de l'espace (appliquée à tout le navigateur en OKLCH)",
      });
      colorIn.addEventListener("input", () => {
        ui.updateWorkspaceById(ws.id, { color: colorIn.value });
        const nextH = Icons ? Icons.hexToOklchHue(colorIn.value).h : 185;
        col.style.setProperty("--col-h", String(nextH));
        syncThemeWithBrowser();
      });

      const activateBtn = el("button", {
        type: "button",
        class: "lib-btn",
        style: "height:28px;padding:0 10px;font-size:12px;",
        textContent: ws.id === activeId ? "Actif" : "Activer",
      });
      activateBtn.addEventListener("click", () => {
        ui.switchWorkspace(ws.id);
        syncThemeWithBrowser();
        renderCurrentSection();
      });

      hdr.appendChild(iconBtn);
      hdr.appendChild(nameIn);
      hdr.appendChild(colorIn);
      hdr.appendChild(activateBtn);

      if (workspaces.length > 1) {
        const delWsBtn = el("button", {
          type: "button",
          class: "hist-del-btn",
          style: "opacity:0.75;",
          title: "Supprimer cet espace",
        });
        if (Icons) delWsBtn.appendChild(Icons.svg("close", 14));
        delWsBtn.addEventListener("click", () => {
          ui.deleteWorkspace(ws.id);
          renderCurrentSection();
        });
        hdr.appendChild(delWsBtn);
      }

      col.appendChild(hdr);

      // Liste des onglets de cet espace (zone de dépôt glisser-déposer)
      const list = el("div", { class: "space-tabs-list" });
      const tabs = ui.getTabsForWorkspace(ws.id).filter(
        (t) => !(t.url || "").startsWith("chrome://onde/content/library.html")
      );

      if (tabs.length === 0) {
        const emptyCol = el("div", {
          style: "padding:24px 12px;text-align:center;opacity:0.75;font-size:12px;display:flex;flex-direction:column;gap:8px;align-items:center;",
        });
        emptyCol.appendChild(el("span", { textContent: "Nouvel espace prêt — glissez un onglet ici." }));
        board.appendChild(col);
        list.appendChild(emptyCol);
      } else {
        for (const t of tabs) {
          const card = el("div", {
            class: "space-tab-card",
            draggable: "true",
            title: t.url,
          });
          if (Icons) card.appendChild(Icons.favicon(t.url, t.iconUrl));
          card.appendChild(el("span", {
            textContent: t.title,
            style: "flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;",
          }));

          const closeT = el("button", { type: "button", class: "hist-del-btn", title: "Fermer l'onglet" });
          if (Icons) closeT.appendChild(Icons.svg("close", 12));
          closeT.addEventListener("click", (ev) => {
            ev.stopPropagation();
            ui.closeTab(t.tabRef);
            setTimeout(renderCurrentSection, 40);
          });
          card.appendChild(closeT);

          card.addEventListener("dragstart", (ev) => {
            ev.stopPropagation();
            draggedTabRef = t.tabRef;
            draggedColWsId = "";
          });
          card.addEventListener("click", () => ui.focusTab(t.tabRef));
          list.appendChild(card);
        }
      }

      col.addEventListener("dragover", (ev) => ev.preventDefault());
      col.addEventListener("drop", (ev) => {
        ev.preventDefault();
        if (draggedTabRef) {
          ui.moveTabToWorkspace(draggedTabRef, ws.id);
          draggedTabRef = null;
          renderCurrentSection();
        } else if (draggedColWsId && draggedColWsId !== ws.id) {
          const arr = ui.getWorkspaces();
          const fromIdx = arr.findIndex((w) => w.id === draggedColWsId);
          const toIdx = arr.findIndex((w) => w.id === ws.id);
          if (fromIdx >= 0 && toIdx >= 0) {
            const [moved] = arr.splice(fromIdx, 1);
            arr.splice(toIdx, 0, moved);
            ui.setWorkspaces(arr);
            renderCurrentSection();
          }
          draggedColWsId = "";
        }
      });

      col.appendChild(list);
      board.appendChild(col);
    });

    const addColBtn = el("button", { type: "button", class: "space-add-col" });
    if (Icons) addColBtn.appendChild(Icons.svg("plus", 20));
    addColBtn.appendChild(el("span", { textContent: "Nouvel espace" }));
    addColBtn.addEventListener("click", () => {
      const palette = ["#0284c7", "#4f46e5", "#059669", "#d97706", "#e11d48", "#0d9488"];
      const created = ui.createWorkspace({
        name: `Espace ${workspaces.length + 1}`,
        color: palette[workspaces.length % palette.length],
        iconName: "compass",
      });
      ui.switchWorkspace(created.id);
      syncThemeWithBrowser();
      renderCurrentSection();
    });
    board.appendChild(addColBtn);

    container.appendChild(board);
  }

  // ========================================================================
  // 3. TÉLÉCHARGEMENTS (avec cas vide soigné)
  // ========================================================================
  async function renderDownloadsSection(container) {
    let list = [];
    try {
      const { Downloads } = ChromeUtils.importESModule("resource://gre/modules/Downloads.sys.mjs");
      const dlList = await Downloads.getList(Downloads.ALL);
      list = await dlList.getAll();
    } catch {}

    const q = searchQuery.trim().toLowerCase();
    const filtered = list.filter((d) => {
      const target = d.target?.path || "";
      const src = d.source?.url || "";
      return !q || target.toLowerCase().includes(q) || src.toLowerCase().includes(q);
    });

    if (filtered.length === 0) {
      container.appendChild(
        makeEmptyState(
          "downloads",
          "Aucun téléchargement",
          "Les fichiers, documents et archives que vous téléchargez avec Onde s'afficheront ici."
        )
      );
      return;
    }

    const card = el("div", { class: "day-card" });
    for (const dl of filtered.slice().reverse()) {
      const path = dl.target?.path || "Fichier";
      const fileName = path.split(/[\\/]/).pop() || path;
      const srcUrl = dl.source?.url || "";

      const row = el("div", { class: "hist-row" });
      if (Icons) row.appendChild(Icons.svg("downloads", 16));
      const lines = el("div", { class: "hist-lines" });
      lines.appendChild(el("div", { class: "hist-title", textContent: fileName }));
      lines.appendChild(el("div", {
        class: "hist-url",
        textContent: dl.succeeded ? `Terminé · ${srcUrl}` : (dl.Canceled ? "Annulé" : "En cours…"),
      }));
      row.appendChild(lines);

      const showBtn = el("button", { type: "button", class: "lib-btn", style: "height:28px;font-size:12px;", textContent: "Dossier" });
      showBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        try { dl.showContainingDirectory(); } catch {}
      });
      row.appendChild(showBtn);
      card.appendChild(row);
    }
    container.appendChild(card);
  }

  // ========================================================================
  // 4. MÉDIAS (onglets audio/vidéo + historique multimédia)
  // ========================================================================
  function renderMediaSection(container) {
    const bwin = getBrowserWin();
    const mediaHosts = /(youtube\.com|youtu\.be|spotify\.com|soundcloud\.com|twitch\.tv|vimeo\.com|dailymotion\.com|deezer\.com|\.(mp4|mp3|webm|png|jpg|pdf)$)/i;
    const items = [];

    if (bwin && bwin.gBrowser) {
      for (const tab of bwin.gBrowser.tabs) {
        const url = tab.linkedBrowser?.currentURI?.spec || "";
        if (tab.soundPlaying || mediaHosts.test(url)) {
          items.push({
            title: tab.label || url,
            url,
            cleanUrl: url.replace(/^https?:\/\/(www\.)?/, ""),
            badge: tab.soundPlaying ? "En lecture" : "Onglet ouvert",
            tabRef: tab,
          });
        }
      }
    }

    if (mediaFilter !== "tabs") {
      for (const h of queryGeckoHistory(30, 250)) {
        if (mediaHosts.test(h.url) && !items.some((i) => i.url === h.url)) {
          items.push({
            title: h.title,
            url: h.url,
            cleanUrl: h.cleanUrl,
            badge: formatHourMinute(h.timeMs),
            tabRef: null,
          });
        }
      }
    }

    const q = searchQuery.trim().toLowerCase();
    const filtered = items.filter((i) => !q || i.title.toLowerCase().includes(q) || i.url.toLowerCase().includes(q));

    if (filtered.length === 0) {
      container.appendChild(
        makeEmptyState(
          "media",
          "Aucun média récent",
          "Vos vidéos, flux audio et onglets sonores actifs apparaîtront automatiquement dans cet espace."
        )
      );
      return;
    }

    const card = el("div", { class: "day-card" });
    for (const item of filtered.slice(0, 50)) {
      const row = el("div", { class: "hist-row" });
      if (Icons) row.appendChild(Icons.favicon(item.url));
      const lines = el("div", { class: "hist-lines" });
      lines.appendChild(el("div", { class: "hist-title", textContent: item.title }));
      lines.appendChild(el("div", { class: "hist-url", textContent: item.cleanUrl }));
      row.appendChild(lines);
      row.appendChild(el("span", { class: "hist-time", textContent: item.badge }));
      row.addEventListener("click", () => {
        if (item.tabRef && bwin?.OndeUI) bwin.OndeUI.focusTab(item.tabRef);
        else openUrl(item.url, false);
      });
      card.appendChild(row);
    }
    container.appendChild(card);
  }

  // ========================================================================
  // 5. APPARENCE (accès rapide & redirection vers Paramètres complets)
  // ========================================================================
  function renderAppearanceSection(container) {
    const bwin = getBrowserWin();
    const cust = bwin?.OndeCustomizer;
    const cfg = cust ? cust.getConfig() : { themeMode: "light", density: "normal" };

    const card = el("div", { class: "day-card", style: "padding:24px;gap:16px;" });
    card.appendChild(el("div", {
      style: "font-size:16px;font-weight:600;",
      textContent: "Direction artistique : Brume & Marée (OKLCH)",
    }));
    card.appendChild(el("p", {
      style: "color:var(--text-secondary);line-height:1.45;",
      textContent: "L'ensemble du navigateur adapte ses surfaces, ses bordures et ses vagues à la couleur de l'espace actif tout en garantissant un contraste supérieur à 4,5:1.",
    }));

    const modeRow = el("div", { style: "display:flex;flex-wrap:wrap;gap:8px;" });
    for (const [val, label] of [
      ["light", "Clair — Brume d'Aube"],
      ["dark", "Sombre — Marée de Nuit"],
      ["auto", "Automatique selon l'heure"],
    ]) {
      const b = el("button", {
        type: "button",
        class: `lib-btn ${cfg.themeMode === val ? "lib-btn-primary" : ""}`,
        textContent: label,
      });
      b.addEventListener("click", () => {
        if (cust) cust.saveConfig({ themeMode: val });
        syncThemeWithBrowser();
        renderCurrentSection();
      });
      modeRow.appendChild(b);
    }
    card.appendChild(modeRow);

    const openSettingsBtn = el("button", {
      type: "button",
      class: "lib-btn lib-btn-primary",
      style: "align-self:flex-start;",
      textContent: "Ouvrir tous les Paramètres d'Onde (Accueil, Raccourcis, Rayons, JSON)…",
    });
    openSettingsBtn.addEventListener("click", () => {
      window.location.href = "chrome://onde/content/settings.html";
    });
    card.appendChild(openSettingsBtn);

    container.appendChild(card);
  }

  // ========================================================================
  // Orchestration des sections & filtres
  // ========================================================================
  function populateFilterDropdown() {
    const ddWrap = document.getElementById("lib-filter-dd");
    const ddLabel = document.getElementById("lib-filter-label");
    const ddMenu = document.getElementById("lib-filter-menu");
    ddMenu.textContent = "";

    if (activeSection === "history") {
      ddWrap.style.display = "inline-flex";
      const opts = [[1, "Aujourd'hui (24 h)"], [7, "7 jours"], [30, "30 jours"], [0, "Tout"]];
      const cur = opts.find(([v]) => v === historyDays) || opts[1];
      ddLabel.textContent = cur[1];
      for (const [val, label] of opts) {
        const b = el("button", {
          type: "button",
          class: "onde-dropdown-opt",
          textContent: label,
          "data-selected": val === historyDays ? "true" : "false",
        });
        b.addEventListener("click", () => {
          historyDays = val;
          ddMenu.removeAttribute("data-open");
          populateFilterDropdown();
          renderCurrentSection();
        });
        ddMenu.appendChild(b);
      }
    } else if (activeSection === "media") {
      ddWrap.style.display = "inline-flex";
      const opts = [["all", "Tous les médias"], ["tabs", "Onglets ouverts"]];
      const cur = opts.find(([v]) => v === mediaFilter) || opts[0];
      ddLabel.textContent = cur[1];
      for (const [val, label] of opts) {
        const b = el("button", {
          type: "button",
          class: "onde-dropdown-opt",
          textContent: label,
          "data-selected": val === mediaFilter ? "true" : "false",
        });
        b.addEventListener("click", () => {
          mediaFilter = val;
          ddMenu.removeAttribute("data-open");
          populateFilterDropdown();
          renderCurrentSection();
        });
        ddMenu.appendChild(b);
      }
    } else {
      ddWrap.style.display = "none";
    }
  }

  function renderCurrentSection() {
    document.getElementById("lib-section-title").textContent = SECTION_TITLES[activeSection] || "Bibliothèque";
    document.querySelectorAll(".lib-nav-btn").forEach((b) => {
      b.setAttribute("data-active", b.dataset.section === activeSection ? "true" : "false");
    });

    const showSearch = ["history", "downloads", "media"].includes(activeSection);
    document.getElementById("lib-search-wrap").style.display = showSearch ? "flex" : "none";
    document.getElementById("hist-view-switch").style.display = activeSection === "history" ? "inline-flex" : "none";

    populateFilterDropdown();

    const container = document.getElementById("lib-content");
    container.textContent = "";

    if (activeSection === "history") {
      if (historyViewMode === "graph") renderHistoryGraph(container);
      else renderHistoryList(container);
    } else if (activeSection === "spaces") {
      renderSpacesBoard(container);
    } else if (activeSection === "downloads") {
      renderDownloadsSection(container);
    } else if (activeSection === "media") {
      renderMediaSection(container);
    } else if (activeSection === "appearance") {
      renderAppearanceSection(container);
    }
  }

  document.querySelectorAll(".lib-nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeSection = btn.dataset.section;
      window.location.hash = activeSection;
      renderCurrentSection();
    });
  });

  window.addEventListener("hashchange", () => {
    const h = (window.location.hash || "").replace(/^#/, "");
    if (["downloads", "media", "spaces", "history", "appearance"].includes(h) && h !== activeSection) {
      activeSection = h;
      renderCurrentSection();
    }
  });

  document.querySelectorAll(".lib-seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      historyViewMode = btn.dataset.hview;
      document.querySelectorAll(".lib-seg-btn").forEach((b) => {
        b.setAttribute("data-active", b === btn ? "true" : "false");
      });
      renderCurrentSection();
    });
  });

  document.getElementById("lib-search-input").addEventListener("input", (ev) => {
    searchQuery = ev.target.value;
    renderCurrentSection();
  });

  const filterBtn = document.getElementById("lib-filter-btn");
  const filterMenu = document.getElementById("lib-filter-menu");
  filterBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    if (filterMenu.getAttribute("data-open") === "true") filterMenu.removeAttribute("data-open");
    else filterMenu.setAttribute("data-open", "true");
  });
  document.addEventListener("click", () => filterMenu.removeAttribute("data-open"));

  renderCurrentSection();
})();
