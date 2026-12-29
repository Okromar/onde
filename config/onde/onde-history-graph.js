// Onde Browser v0.9.0 — Vue secondaire Graphe d'historique (Ctrl+Shift+H)
// Menu de période personnalisé (zéro <select> natif, modèle image 8) + infobulle de titre au survol de chaque nœud.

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
        if (!node.uri || node.uri.startsWith("about:") || node.uri.startsWith("chrome:") || node.uri.startsWith("moz-extension:")) continue;
        let host = "autres";
        try { host = new URL(node.uri).hostname.replace(/^www\./, "") || "autres"; } catch {}
        entries.push({
          title: node.title || host,
          url: node.uri,
          host,
          time: Math.floor((node.time || 0) / 1000),
        });
      }
      container.containerOpen = false;
    } catch (e) {
      console.error("[Onde Graph] Lecture historique impossible:", e);
    }
    return entries;
  }

  function hashColor(str) {
    const palette = ["#0d9488", "#0284c7", "#2563eb", "#059669", "#d97706", "#e11d48", "#4f46e5"];
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
    return palette[Math.abs(h) % palette.length];
  }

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

  function openUrlInTab(url, inBackground = false) {
    if (!inBackground) close();
    if (win.gBrowser && url) {
      const tab = win.gBrowser.addTrustedTab(url);
      if (!inBackground) win.gBrowser.selectedTab = tab;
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
    const domains = Array.from(domainMap.entries()).slice(0, 26);
    const domainCount = Math.max(1, domains.length);

    const centerNode = { id: "root", type: "root", label: "Historique Onde", x: 0, y: 0, r: 12, color: "#0d9488" };
    builtNodes.push(centerNode);

    domains.forEach(([host, pages], idx) => {
      const angle = (idx / domainCount) * Math.PI * 2;
      const ringR = 135 + (idx % 3) * 40;
      const dx = Math.cos(angle) * ringR;
      const dy = Math.sin(angle) * ringR;
      const color = hashColor(host);
      const dNode = {
        id: "dom:" + host,
        type: "domain",
        label: `${host} (${pages.length})`,
        x: dx,
        y: dy,
        r: Math.min(10, 5.5 + Math.sqrt(pages.length) * 1.3),
        color,
      };
      builtNodes.push(dNode);
      builtEdges.push({ from: centerNode, to: dNode });

      const subPages = pages.slice(0, 10);
      const subCount = Math.max(1, subPages.length);
      subPages.forEach((p, pIdx) => {
        const spread = Math.min(Math.PI * 1.05, subCount * 0.30);
        const pAngle = angle - spread / 2 + (subCount === 1 ? 0 : (pIdx / (subCount - 1)) * spread);
        const pDist = 56 + (pIdx % 2) * 22;
        const pNode = {
          id: "page:" + p.url,
          type: "page",
          label: p.title,
          url: p.url,
          x: dx + Math.cos(pAngle) * pDist,
          y: dy + Math.sin(pAngle) * pDist,
          r: 4.5,
          color,
        };
        builtNodes.push(pNode);
        builtEdges.push({ from: dNode, to: pNode });
      });
    });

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

    const isDark = root.getAttribute("onde-theme") === "dark";
    const textCol = isDark ? "#e2e8f0" : "#1e293b";
    const edgeBase = isDark ? "rgba(255,255,255,0.13)" : "rgba(15,23,42,0.13)";

    ctx.save();
    ctx.translate(w / 2 + panX, h / 2 + panY);
    ctx.scale(zoom, zoom);

    for (const e of edges) {
      const highlighted = hoveredNode && (e.from === hoveredNode || e.to === hoveredNode);
      ctx.beginPath();
      ctx.moveTo(e.from.x, e.from.y);
      ctx.lineTo(e.to.x, e.to.y);
      ctx.strokeStyle = highlighted ? (hoveredNode.color || "#0d9488") : edgeBase;
      ctx.lineWidth = (highlighted ? 1.8 : 1) / zoom;
      ctx.stroke();
    }

    for (const n of nodes) {
      const isHover = n === hoveredNode;
      ctx.beginPath();
      ctx.arc(n.x, n.y, isHover ? n.r * 1.4 : n.r, 0, Math.PI * 2);
      ctx.fillStyle = n.color;
      ctx.fill();

      if (n.type !== "page" || zoom >= 1.35) {
        ctx.font = `12px "Segoe UI Variable", system-ui, sans-serif`;
        ctx.fillStyle = textCol;
        const shortLabel = n.label.length > 30 ? n.label.slice(0, 29) + "…" : n.label;
        ctx.fillText(shortLabel, n.x + n.r + 5, n.y + 4);
      }
    }

    ctx.restore();

    // Infobulle flottante au survol du nœud
    const tip = doc.getElementById("onde-graph-hover-tip");
    if (tip) {
      if (hoveredNode) {
        const sx = w / 2 + panX + hoveredNode.x * zoom;
        const sy = h / 2 + panY + hoveredNode.y * zoom;
        tip.textContent = hoveredNode.label;
        tip.style.left = `${Math.min(w - 220, Math.max(12, Math.round(sx + 12)))}px`;
        tip.style.top = `${Math.max(12, Math.round(sy - 32))}px`;
        tip.style.display = "block";
      } else {
        tip.style.display = "none";
      }
    }
  }

  function refreshData() {
    rawEntries = queryHistory(currentDays, 180);
    buildGraphData(rawEntries, searchQuery);
    drawGraph();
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

    const header = el("div", { id: "onde-graph-header" });
    header.appendChild(el("span", { textContent: "Graphe d'historique", style: "font-weight:600;font-size:16px;" }));

    const search = el("input", {
      id: "onde-graph-search",
      type: "text",
      placeholder: "Filtrer les nœuds par titre ou domaine…",
    });
    search.addEventListener("input", () => {
      searchQuery = search.value;
      buildGraphData(rawEntries, searchQuery);
      drawGraph();
    });

    const controls = el("div", { style: "display:flex;align-items:center;gap:8px;" });

    const listBtn = el("button", { class: "onde-chip-btn", textContent: "Vue Liste (Ctrl+H)" });
    listBtn.addEventListener("click", () => {
      close();
      if (win.OndeUI && win.OndeUI.openLibrary) win.OndeUI.openLibrary("history");
    });

    // Menu de période personnalisé (modèle image 8, sans <select> natif)
    const dd = el("div", { class: "onde-dropdown" });
    const ddBtn = el("button", { class: "onde-dropdown-btn" });
    const ddLabel = el("span", { textContent: "7 jours" });
    ddBtn.appendChild(ddLabel);
    if (win.OndeIcons) ddBtn.appendChild(win.OndeIcons.svgForDoc(doc, "chevronDown", 14));
    const ddMenu = el("div", { class: "onde-dropdown-menu" });

    for (const [val, label] of [["1", "24 h"], ["7", "7 jours"], ["30", "30 jours"], ["0", "Tout"]]) {
      const opt = el("button", {
        class: "onde-dropdown-opt",
        textContent: label,
        "data-selected": val === "7" ? "true" : "false",
      });
      opt.addEventListener("click", () => {
        currentDays = parseInt(val, 10) || 0;
        ddLabel.textContent = label;
        for (const c of ddMenu.children) c.setAttribute("data-selected", c === opt ? "true" : "false");
        ddMenu.removeAttribute("data-open");
        refreshData();
      });
      ddMenu.appendChild(opt);
    }

    ddBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (ddMenu.getAttribute("data-open") === "true") ddMenu.removeAttribute("data-open");
      else ddMenu.setAttribute("data-open", "true");
    });
    dd.appendChild(ddBtn);
    dd.appendChild(ddMenu);

    const closeBtn = el("button", { class: "onde-chip-btn", title: "Fermer (Échap)" });
    if (win.OndeIcons) closeBtn.appendChild(win.OndeIcons.svgForDoc(doc, "close", 16));
    else closeBtn.textContent = "✕";
    closeBtn.addEventListener("click", close);

    controls.appendChild(listBtn);
    controls.appendChild(dd);
    controls.appendChild(closeBtn);

    header.appendChild(search);
    header.appendChild(controls);

    const body = el("div", { id: "onde-graph-body" });
    const canvas = el("canvas", { id: "onde-graph-canvas" });
    const hoverTip = el("div", { id: "onde-graph-hover-tip" });
    body.appendChild(canvas);
    body.appendChild(hoverTip);

    const footer = el("div", {
      id: "onde-graph-info",
      textContent: "Survolez un nœud pour lire son titre · Molette pour zoomer · Clic pour ouvrir · Clic milieu = nouvel onglet",
    });

    canvas.addEventListener("wheel", (ev) => {
      ev.preventDefault();
      zoom = Math.max(0.4, Math.min(3.4, zoom * (ev.deltaY < 0 ? 1.12 : 0.89)));
      drawGraph();
    }, { passive: false });

    canvas.addEventListener("mousedown", (ev) => {
      if (ev.button !== 0) return;
      isDragging = true;
      dragMoved = false;
      lastX = ev.clientX;
      lastY = ev.clientY;
    });

    win.addEventListener("mousemove", (ev) => {
      if (!isOpen()) return;
      if (isDragging) {
        const dx = ev.clientX - lastX;
        const dy = ev.clientY - lastY;
        if (Math.abs(dx) + Math.abs(dy) > 3) dragMoved = true;
        panX += dx;
        panY += dy;
        lastX = ev.clientX;
        lastY = ev.clientY;
        drawGraph();
      } else {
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
      if (hit && hit.type === "page" && hit.url) openUrlInTab(hit.url, false);
    });

    canvas.addEventListener("auxclick", (ev) => {
      if (ev.button !== 1) return;
      const hit = findNodeAt(canvas, ev.clientX, ev.clientY);
      if (hit && hit.type === "page" && hit.url) openUrlInTab(hit.url, true);
    });

    doc.addEventListener("click", () => ddMenu.removeAttribute("data-open"));
    bd.addEventListener("click", (ev) => { if (ev.target === bd) close(); });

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
  }

  function close() {
    const bd = doc.getElementById("onde-graph-backdrop");
    if (bd) bd.removeAttribute("data-open");
  }

  function isOpen() {
    const bd = doc.getElementById("onde-graph-backdrop");
    return !!(bd && bd.getAttribute("data-open") === "true");
  }

  win.OndeHistoryGraph = { open, close, isOpen };
})(this);
