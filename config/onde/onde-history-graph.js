// Onde Browser — Arbre & Graphe d'historique façon Obsidian (Ctrl+Shift+H)
// Lit le vrai historique Gecko (nsINavHistoryService) et l'affiche en
// 1) Graphe interactif (domaines + pages reliées, zoom/pan, survol, clic = ouvrir)
// 2) Arbre repliable par date et domaine.

(function initOndeHistoryGraph(win) {
  if (!win || win.OndeHistoryGraph) return;

  const doc = win.document;
  const root = doc.documentElement;
  if (!root || root.getAttribute("windowtype") !== "navigator:browser") return;

  const HTML_NS = "http://www.w3.org/1999/xhtml";

  function el(tag, attrs = {}) {
    const node = doc.createElementNS(HTML_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "textContent") node.textContent = v;
      else node.setAttribute(k, v);
    }
    return node;
  }

  function queryHistory(daysBack = 7, maxResults = 160) {
    const entries = [];
    try {
      const historySvc = Cc["@mozilla.org/browser/nav-history-service;1"].getService(Ci.nsINavHistoryService);
      const query = historySvc.getNewQuery();
      const options = historySvc.getNewQueryOptions();
      options.sortingMode = options.SORT_BY_DATE_DESCENDING;
      options.maxResults = maxResults;
      if (daysBack > 0) {
        const nowUs = Date.now() * 1000;
        query.beginTimeReference = query.TIME_RELATIVE_EPOCH;
        query.beginTime = nowUs - daysBack * 24 * 3600 * 1000 * 1000;
      }
      const result = historySvc.executeQuery(query, options);
      const container = result.root;
      container.containerOpen = true;
      for (let i = 0; i < container.childCount; i++) {
        const node = container.getChild(i);
        if (!node.uri || node.uri.startsWith("about:") || node.uri.startsWith("moz-extension:")) continue;
        let host = "autres";
        try { host = new URL(node.uri).hostname.replace(/^www\./, "") || "autres"; } catch {}
        entries.push({
          title: node.title || host,
          url: node.uri,
          host,
          time: Math.floor((node.time || 0) / 1000), // ms
          visits: node.accessCount || 1,
        });
      }
      container.containerOpen = false;
    } catch (e) {
      console.error("[Onde Graph] Lecture historique impossible:", e);
    }
    return entries;
  }

  function hashColor(str) {
    const palette = [
      "#38bdf8", "#a855f7", "#10b981", "#f59e0b",
      "#f43f5e", "#ec4899", "#14b8a6", "#6366f1",
      "#84cc16", "#fb923c",
    ];
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
    return palette[Math.abs(h) % palette.length];
  }

  function formatTime(ms) {
    if (!ms) return "";
    try {
      const d = new Date(ms);
      return d.toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
    } catch {
      return "";
    }
  }

  // État du graphe
  let currentView = "graph"; // "graph" | "tree"
  let currentDays = 7;
  let searchQuery = "";
  let rawEntries = [];
  let nodes = [];
  let edges = [];
  let hoveredNode = null;
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let isDragging = false;
  let dragMoved = false;
  let lastX = 0;
  let lastY = 0;
  let animFrame = null;

  function openUrlInTab(url) {
    close();
    if (win.gBrowser && url) {
      win.gBrowser.selectedTab = win.gBrowser.addTrustedTab(url);
    }
  }

  function buildGraphData(entries, filter) {
    const q = (filter || "").trim().toLowerCase();
    const filtered = entries.filter(
      (e) => !q || e.title.toLowerCase().includes(q) || e.url.toLowerCase().includes(q) || e.host.toLowerCase().includes(q)
    );

    const domainMap = new Map();
    for (const item of filtered) {
      if (!domainMap.has(item.host)) domainMap.set(item.host, []);
      domainMap.get(item.host).push(item);
    }

    const builtNodes = [];
    const builtEdges = [];
    const domains = Array.from(domainMap.entries()).slice(0, 28);
    const domainCount = Math.max(1, domains.length);

    // Nœud racine central "Onde"
    const centerNode = {
      id: "root",
      type: "root",
      label: "Historique",
      x: 0,
      y: 0,
      r: 13,
      color: "#a855f7",
    };
    builtNodes.push(centerNode);

    const pageNodeByUrl = new Map();

    domains.forEach(([host, pages], idx) => {
      const angle = (idx / domainCount) * Math.PI * 2;
      const ringR = 135 + (idx % 3) * 42;
      const dx = Math.cos(angle) * ringR;
      const dy = Math.sin(angle) * ringR;
      const color = hashColor(host);
      const dNode = {
        id: "dom:" + host,
        type: "domain",
        label: host,
        count: pages.length,
        x: dx,
        y: dy,
        r: Math.min(11, 6 + Math.sqrt(pages.length) * 1.4),
        color,
      };
      builtNodes.push(dNode);
      builtEdges.push({ from: centerNode, to: dNode, kind: "root" });

      const subPages = pages.slice(0, 12);
      const subCount = Math.max(1, subPages.length);
      subPages.forEach((p, pIdx) => {
        const spread = Math.min(Math.PI * 1.1, subCount * 0.32);
        const pAngle = angle - spread / 2 + (subCount === 1 ? 0 : (pIdx / (subCount - 1)) * spread);
        const pDist = 58 + (pIdx % 2) * 24;
        const pNode = {
          id: "page:" + p.url,
          type: "page",
          label: p.title,
          url: p.url,
          host: p.host,
          time: p.time,
          x: dx + Math.cos(pAngle) * pDist,
          y: dy + Math.sin(pAngle) * pDist,
          r: 4.5,
          color,
        };
        builtNodes.push(pNode);
        builtEdges.push({ from: dNode, to: pNode, kind: "domain" });
        pageNodeByUrl.set(p.url, pNode);
      });
    });

    // Liens chronologiques légers entre pages visitées à moins de 15 min d'intervalle
    for (let i = 0; i < filtered.length - 1; i++) {
      const a = pageNodeByUrl.get(filtered[i].url);
      const b = pageNodeByUrl.get(filtered[i + 1].url);
      if (a && b && a !== b && Math.abs(filtered[i].time - filtered[i + 1].time) < 15 * 60 * 1000) {
        builtEdges.push({ from: a, to: b, kind: "trail" });
      }
    }

    nodes = builtNodes;
    edges = builtEdges;
  }

  function drawGraph() {
    const canvas = doc.getElementById("onde-graph-canvas");
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = win.devicePixelRatio || 1;
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(240, Math.floor(rect.height));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const isLight = root.getAttribute("onde-theme") === "light";
    const textCol = isLight ? "#0f172a" : "#e2e8f0";
    const mutedCol = isLight ? "rgba(15,23,42,0.45)" : "rgba(226,232,240,0.45)";
    const edgeBase = isLight ? "rgba(15,23,42,0.12)" : "rgba(255,255,255,0.12)";
    const trailCol = isLight ? "rgba(168,85,247,0.22)" : "rgba(168,85,247,0.28)";

    ctx.save();
    ctx.translate(w / 2 + panX, h / 2 + panY);
    ctx.scale(zoom, zoom);

    // Arêtes
    for (const e of edges) {
      const highlighted = hoveredNode && (e.from === hoveredNode || e.to === hoveredNode);
      ctx.beginPath();
      ctx.moveTo(e.from.x, e.from.y);
      ctx.lineTo(e.to.x, e.to.y);
      if (highlighted) {
        ctx.strokeStyle = hoveredNode.color || "#a855f7";
        ctx.lineWidth = 1.8 / zoom;
      } else if (e.kind === "trail") {
        ctx.strokeStyle = trailCol;
        ctx.lineWidth = 0.9 / zoom;
      } else {
        ctx.strokeStyle = edgeBase;
        ctx.lineWidth = 1 / zoom;
      }
      ctx.stroke();
    }

    // Nœuds
    for (const n of nodes) {
      const isHover = n === hoveredNode;
      const connected = hoveredNode && edges.some((e) => (e.from === hoveredNode && e.to === n) || (e.to === hoveredNode && e.from === n));
      const dimmed = hoveredNode && !isHover && !connected;

      ctx.globalAlpha = dimmed ? 0.22 : 1;
      ctx.beginPath();
      ctx.arc(n.x, n.y, isHover ? n.r * 1.45 : n.r, 0, Math.PI * 2);
      ctx.fillStyle = n.color;
      ctx.fill();

      if (isHover || n.type === "root") {
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r * 2.1, 0, Math.PI * 2);
        ctx.fillStyle = n.color;
        ctx.globalAlpha = dimmed ? 0.05 : 0.16;
        ctx.fill();
        ctx.globalAlpha = dimmed ? 0.22 : 1;
      }

      // Libellés : toujours visibles sur domaines/racine, et sur pages si zoomé ou survolé
      if (n.type !== "page" || isHover || connected || zoom >= 1.35) {
        ctx.font = `${n.type === "page" ? 11 : 12}px "Segoe UI", system-ui, sans-serif`;
        ctx.fillStyle = isHover || n.type !== "page" ? textCol : mutedCol;
        const shortLabel = n.label.length > 34 ? n.label.slice(0, 33) + "…" : n.label;
        ctx.fillText(shortLabel, n.x + n.r + 5, n.y + 4);
      }
    }

    ctx.restore();
    ctx.globalAlpha = 1;

    // Infobulle en bas si survol d'une page
    const info = doc.getElementById("onde-graph-info");
    if (info) {
      if (hoveredNode && hoveredNode.type === "page") {
        info.textContent = `${hoveredNode.label} — ${hoveredNode.url} (${formatTime(hoveredNode.time)}) · Cliquer pour ouvrir`;
      } else if (hoveredNode && hoveredNode.type === "domain") {
        info.textContent = `${hoveredNode.label} (${hoveredNode.count} pages visitées)`;
      } else {
        info.textContent = `${nodes.length - 1} nœuds · Molette pour zoomer, glisser pour déplacer, cliquer sur une page pour l'ouvrir`;
      }
    }
  }

  function renderTreeView() {
    const treeWrap = doc.getElementById("onde-graph-tree");
    if (!treeWrap) return;
    treeWrap.textContent = "";

    const q = (searchQuery || "").trim().toLowerCase();
    const filtered = rawEntries.filter(
      (e) => !q || e.title.toLowerCase().includes(q) || e.url.toLowerCase().includes(q) || e.host.toLowerCase().includes(q)
    );

    if (filtered.length === 0) {
      treeWrap.appendChild(el("div", {
        textContent: "Aucune page trouvée dans l'historique pour cette période.",
        style: "padding:24px;opacity:0.65;text-align:center;",
      }));
      return;
    }

    const byDomain = new Map();
    for (const item of filtered) {
      if (!byDomain.has(item.host)) byDomain.set(item.host, []);
      byDomain.get(item.host).push(item);
    }

    for (const [host, pages] of byDomain.entries()) {
      const details = el("details", { class: "onde-tree-group", open: "open" });
      const summary = el("summary", { class: "onde-tree-domain" });
      const dot = el("span", { class: "onde-tree-dot" });
      dot.style.backgroundColor = hashColor(host);
      summary.appendChild(dot);
      summary.appendChild(el("span", { textContent: host }));
      summary.appendChild(el("span", { class: "onde-tree-count", textContent: `${pages.length}` }));
      details.appendChild(summary);

      const list = el("div", { class: "onde-tree-items" });
      for (const p of pages) {
        const row = el("div", { class: "onde-tree-item", title: p.url });
        row.appendChild(el("span", { class: "onde-tree-title", textContent: p.title }));
        row.appendChild(el("span", { class: "onde-tree-time", textContent: formatTime(p.time) }));
        row.addEventListener("click", () => openUrlInTab(p.url));
        list.appendChild(row);
      }
      details.appendChild(list);
      treeWrap.appendChild(details);
    }
  }

  function refreshData() {
    rawEntries = queryHistory(currentDays, 180);
    buildGraphData(rawEntries, searchQuery);
    if (currentView === "graph") drawGraph();
    else renderTreeView();
  }

  function switchView(view) {
    currentView = view;
    const canvas = doc.getElementById("onde-graph-canvas");
    const tree = doc.getElementById("onde-graph-tree");
    const bGraph = doc.getElementById("onde-gview-graph");
    const bTree = doc.getElementById("onde-gview-tree");
    if (canvas) canvas.style.display = view === "graph" ? "block" : "none";
    if (tree) tree.style.display = view === "tree" ? "block" : "none";
    if (bGraph) bGraph.setAttribute("data-active", view === "graph" ? "true" : "false");
    if (bTree) bTree.setAttribute("data-active", view === "tree" ? "true" : "false");
    if (view === "graph") drawGraph();
    else renderTreeView();
  }

  function findNodeAt(canvas, clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const wx = (clientX - rect.left - rect.width / 2 - panX) / zoom;
    const wy = (clientY - rect.top - rect.height / 2 - panY) / zoom;
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      const hitR = Math.max(10 / zoom, n.r + 4);
      const dx = wx - n.x;
      const dy = wy - n.y;
      if (dx * dx + dy * dy <= hitR * hitR) return n;
    }
    return null;
  }

  function setupUI() {
    if (doc.getElementById("onde-graph-backdrop")) return;

    const bd = el("div", { id: "onde-graph-backdrop" });
    const panel = el("div", { id: "onde-graph-panel" });

    // Barre d'en-tête
    const header = el("div", { id: "onde-graph-header" });
    header.appendChild(el("span", { textContent: "Arbre d'historique", style: "font-weight:600;font-size:14px;" }));

    const search = el("input", {
      id: "onde-graph-search",
      type: "text",
      placeholder: "Filtrer par titre ou site…",
    });
    search.addEventListener("input", () => {
      searchQuery = search.value;
      buildGraphData(rawEntries, searchQuery);
      if (currentView === "graph") drawGraph();
      else renderTreeView();
    });

    const controls = el("div", { style: "display:flex;align-items:center;gap:6px;" });

    const bGraph = el("button", { id: "onde-gview-graph", class: "onde-chip-btn", textContent: "Graphe", "data-active": "true" });
    const bTree = el("button", { id: "onde-gview-tree", class: "onde-chip-btn", textContent: "Arbre", "data-active": "false" });
    bGraph.addEventListener("click", () => switchView("graph"));
    bTree.addEventListener("click", () => switchView("tree"));

    const rangeSelect = el("select", { id: "onde-graph-range", class: "onde-select" });
    for (const [val, label] of [["1", "24 h"], ["7", "7 jours"], ["30", "30 jours"], ["0", "Tout"]]) {
      const opt = el("option", { value: val, textContent: label });
      if (val === "7") opt.setAttribute("selected", "selected");
      rangeSelect.appendChild(opt);
    }
    rangeSelect.addEventListener("change", () => {
      currentDays = parseInt(rangeSelect.value, 10) || 0;
      refreshData();
    });

    const closeBtn = el("button", { class: "onde-chip-btn", textContent: "✕", title: "Fermer (Échap)" });
    closeBtn.addEventListener("click", close);

    controls.appendChild(bGraph);
    controls.appendChild(bTree);
    controls.appendChild(rangeSelect);
    controls.appendChild(closeBtn);

    header.appendChild(search);
    header.appendChild(controls);

    // Zone canvas + arbre
    const body = el("div", { id: "onde-graph-body" });
    const canvas = el("canvas", { id: "onde-graph-canvas" });
    const tree = el("div", { id: "onde-graph-tree", style: "display:none;" });
    body.appendChild(canvas);
    body.appendChild(tree);

    const footer = el("div", { id: "onde-graph-info" });

    // Interactions canvas (zoom, pan, survol, clic)
    canvas.addEventListener("wheel", (ev) => {
      ev.preventDefault();
      const factor = ev.deltaY < 0 ? 1.12 : 0.89;
      zoom = Math.max(0.35, Math.min(3.5, zoom * factor));
      drawGraph();
    }, { passive: false });

    canvas.addEventListener("mousedown", (ev) => {
      isDragging = true;
      dragMoved = false;
      lastX = ev.clientX;
      lastY = ev.clientY;
    });

    win.addEventListener("mousemove", (ev) => {
      const openBd = doc.getElementById("onde-graph-backdrop");
      if (!openBd || openBd.getAttribute("data-open") !== "true") return;
      if (isDragging) {
        const dx = ev.clientX - lastX;
        const dy = ev.clientY - lastY;
        if (Math.abs(dx) + Math.abs(dy) > 3) dragMoved = true;
        panX += dx;
        panY += dy;
        lastX = ev.clientX;
        lastY = ev.clientY;
        drawGraph();
      } else if (currentView === "graph") {
        const hit = findNodeAt(canvas, ev.clientX, ev.clientY);
        if (hit !== hoveredNode) {
          hoveredNode = hit;
          canvas.style.cursor = hit && hit.type === "page" ? "pointer" : "grab";
          drawGraph();
        }
      }
    });

    win.addEventListener("mouseup", () => { isDragging = false; });

    canvas.addEventListener("click", (ev) => {
      if (dragMoved) return;
      const hit = findNodeAt(canvas, ev.clientX, ev.clientY);
      if (hit && hit.type === "page" && hit.url) {
        openUrlInTab(hit.url);
      }
    });

    bd.addEventListener("click", (ev) => {
      if (ev.target === bd) close();
    });

    panel.appendChild(header);
    panel.appendChild(body);
    panel.appendChild(footer);
    bd.appendChild(panel);
    root.appendChild(bd);
  }

  function open() {
    setupUI();
    zoom = 1;
    panX = 0;
    panY = 0;
    hoveredNode = null;
    const bd = doc.getElementById("onde-graph-backdrop");
    if (bd) bd.setAttribute("data-open", "true");
    refreshData();
    const search = doc.getElementById("onde-graph-search");
    if (search) search.focus();
  }

  function close() {
    const bd = doc.getElementById("onde-graph-backdrop");
    if (bd) bd.removeAttribute("data-open");
    if (animFrame) { win.cancelAnimationFrame(animFrame); animFrame = null; }
  }

  function isOpen() {
    const bd = doc.getElementById("onde-graph-backdrop");
    return !!(bd && bd.getAttribute("data-open") === "true");
  }

  win.OndeHistoryGraph = { open, close, isOpen };
})(this);
