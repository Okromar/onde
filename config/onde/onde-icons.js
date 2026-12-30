// Onde Browser v0.9.0 — Jeu d'icônes SVG exclusif « L'eau et l'onde » & utilitaires OKLCH
// Grille 16 px, trait 1,5 px, bouts arrondis, currentColor, motif de vague discret.
// Utilisable à la fois dans browser.xhtml (win.OndeIcons) et dans les pages chrome://onde/.

(function initOndeIcons(global) {
  if (global.OndeIcons) return;

  const SVG_NS = "http://www.w3.org/2000/svg";

  // Définitions sur grille 16×16, stroke-width 1.5, round caps & joins
  const ICONS = {
    onde: [
      ["path", { d: "M2 6.2c2-1.8 4-1.8 6 0s4 1.8 6 0" }],
      ["path", { d: "M2 10.2c2-1.8 4-1.8 6 0s4 1.8 6 0" }],
    ],
    home: [
      ["path", { d: "M2.5 7.4L8 2.6l5.5 4.8v5.6a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1z" }],
      ["path", { d: "M5.3 11.1c.9-.7 1.8-.7 2.7 0s1.8.7 2.7 0" }],
    ],
    sidebar: [
      ["rect", { x: "2", y: "2.5", width: "12", height: "11", rx: "2.2" }],
      ["path", { d: "M6 2.5v11" }],
      ["path", { d: "M3.3 6.2c.5-.4 1-.4 1.5 0" }],
    ],
    library: [
      ["path", { d: "M3 3v9.5" }],
      ["path", { d: "M6.3 3v9.5" }],
      ["path", { d: "M9.6 3.4l2.8 9.1" }],
      ["path", { d: "M2.2 13.8c2-.9 3.8-.9 5.8 0s3.8.9 5.8 0" }],
    ],
    history: [
      ["circle", { cx: "8", cy: "8", r: "5.6" }],
      ["path", { d: "M8 4.8V8l2.2 1.4" }],
      ["path", { d: "M5.4 11.1c.9-.5 1.7-.5 2.6 0s1.7.5 2.6 0" }],
    ],
    downloads: [
      ["path", { d: "M8 2.5v7.8m0 0L5.2 7.6M8 10.3l2.8-2.7" }],
      ["path", { d: "M2.5 13c1.8-1 3.7-1 5.5 0s3.7 1 5.5 0" }],
    ],
    media: [
      ["path", { d: "M4.2 3.6l7.8 4.4-7.8 4.4z" }],
      ["path", { d: "M13.2 5.5c.8 1.5.8 3.5 0 5" }],
    ],
    spaces: [
      ["rect", { x: "2", y: "3", width: "3.3", height: "10", rx: "1" }],
      ["rect", { x: "6.35", y: "3", width: "3.3", height: "10", rx: "1" }],
      ["rect", { x: "10.7", y: "3", width: "3.3", height: "10", rx: "1" }],
    ],
    appearance: [
      ["path", { d: "M8 2.2C5.2 5.4 3.5 7.6 3.5 10a4.5 4.5 0 0 0 9 0c0-2.4-1.7-4.6-4.5-7.8z" }],
      ["path", { d: "M5.5 10.4c.8-.6 1.7-.6 2.5 0s1.7.6 2.5 0" }],
    ],
    settings: [
      ["path", { d: "M2.5 5.2h11" }],
      ["path", { d: "M2.5 10.8h11" }],
      ["circle", { cx: "5.8", cy: "5.2", r: "1.7" }],
      ["circle", { cx: "10.2", cy: "10.8", r: "1.7" }],
    ],
    plus: [
      ["path", { d: "M8 3.2v9.6M3.2 8h9.6" }],
    ],
    back: [
      ["path", { d: "M12.8 8H3.4M7 4.4L3.4 8 7 11.6" }],
    ],
    forward: [
      ["path", { d: "M3.2 8h9.4M9 4.4L12.6 8 9 11.6" }],
    ],
    reload: [
      ["path", { d: "M13.2 8a5.2 5.2 0 1 1-1.5-3.7L13.2 5.8" }],
      ["path", { d: "M13.2 2.6v3.2H10" }],
    ],
    search: [
      ["circle", { cx: "7.2", cy: "7.2", r: "4.6" }],
      ["path", { d: "M10.6 10.6l3 3" }],
    ],
    siteTune: [
      ["path", { d: "M2.8 5.5c1.7-.8 3.4-.8 5.1 0s3.4.8 5.3 0" }],
      ["path", { d: "M2.8 10.5h10.4" }],
      ["circle", { cx: "10", cy: "10.5", r: "1.6" }],
    ],
    share: [
      ["path", { d: "M8 10.2V2.8m0 0L5.3 5.5M8 2.8l2.7 2.7" }],
      ["path", { d: "M3 10.2v2.3a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-2.3" }],
    ],
    screenshot: [
      ["rect", { x: "2.2", y: "4.2", width: "11.6", height: "8.6", rx: "1.8" }],
      ["circle", { cx: "8", cy: "8.5", r: "2.1" }],
      ["path", { d: "M5.5 4.2l.8-1.4h3.4l.8 1.4" }],
    ],
    bookmark: [
      ["path", { d: "M4 2.6h8a.8.8 0 0 1 .8.8v10L8 10.4l-4.8 3v-10a.8.8 0 0 1 .8-.8z" }],
    ],
    bookmarkFilled: [
      ["path", { d: "M4 2.6h8a.8.8 0 0 1 .8.8v10L8 10.4l-4.8 3v-10a.8.8 0 0 1 .8-.8z", fill: "currentColor" }],
    ],
    shieldLock: [
      ["path", { d: "M8 2.2l5 1.8v3.8c0 3.2-2.1 5.3-5 6.2-2.9-.9-5-3-5-6.2V4z" }],
      ["path", { d: "M6 8.2l1.4 1.4 2.8-2.8" }],
    ],
    shieldAlert: [
      ["path", { d: "M8 2.2l5 1.8v3.8c0 3.2-2.1 5.3-5 6.2-2.9-.9-5-3-5-6.2V4z" }],
      ["path", { d: "M8 5.4v3.2M8 10.8h.01" }],
    ],
    trash: [
      ["path", { d: "M3.2 4.5h9.6M6 4.5V3.2a.8.8 0 0 1 .8-.8h2.4a.8.8 0 0 1 .8.8v1.3" }],
      ["path", { d: "M4.4 4.5l.6 8.3a1 1 0 0 0 1 .9h4a1 1 0 0 0 1-.9l.6-8.3" }],
    ],
    cookie: [
      ["path", { d: "M8 2.4a5.6 5.6 0 1 0 5.6 5.6 2.2 2.2 0 0 1-2.4-2.2 2.2 2.2 0 0 1-2.2-2.4A2 2 0 0 1 8 2.4z" }],
      ["circle", { cx: "6.2", cy: "7.8", r: "0.6", fill: "currentColor" }],
      ["circle", { cx: "8.8", cy: "10.2", r: "0.6", fill: "currentColor" }],
    ],
    extension: [
      ["path", { d: "M3.2 5.5h2.3a1.4 1.4 0 1 1 2.8 0h2.9v2.8a1.4 1.4 0 1 1 0 2.8v2.1H3.2z" }],
    ],
    folder: [
      ["path", { d: "M2 4.8A1.6 1.6 0 0 1 3.6 3.2h2.6l1.4 1.5h4.8A1.6 1.6 0 0 1 14 6.3v5.4a1.6 1.6 0 0 1-1.6 1.6H3.6A1.6 1.6 0 0 1 2 11.7z" }],
    ],
    folderOpen: [
      ["path", { d: "M2 5A1.6 1.6 0 0 1 3.6 3.4h2.5l1.4 1.4h4.9A1.6 1.6 0 0 1 14 6.4V7H2z" }],
      ["path", { d: "M2 7h12l-1.2 5.8a1.2 1.2 0 0 1-1.2 1H4.4a1.2 1.2 0 0 1-1.2-1z" }],
    ],
    pin: [
      ["path", { d: "M5.5 2.8h5l-.8 3.6 2 1.8v1H4.3v-1l2-1.8z" }],
      ["path", { d: "M8 9.2v4.2" }],
    ],
    splitH: [
      ["rect", { x: "2", y: "2.8", width: "12", height: "10.4", rx: "2" }],
      ["path", { d: "M8 2.8v10.4" }],
    ],
    splitV: [
      ["rect", { x: "2", y: "2.8", width: "12", height: "10.4", rx: "2" }],
      ["path", { d: "M2 8h12" }],
    ],
    customizeToolbar: [
      ["rect", { x: "2", y: "3", width: "12", height: "4", rx: "1.2" }],
      ["path", { d: "M4.5 10.2h7M6 12.8h4" }],
    ],
    menu: [
      ["path", { d: "M2.8 4.6h10.4" }],
      ["path", { d: "M2.8 8c1.7-.7 3.5-.7 5.2 0s3.5.7 5.2 0" }],
      ["path", { d: "M2.8 11.4h10.4" }],
    ],
    overflow: [
      ["circle", { cx: "4", cy: "8", r: "1", fill: "currentColor" }],
      ["circle", { cx: "8", cy: "8", r: "1", fill: "currentColor" }],
      ["circle", { cx: "12", cy: "8", r: "1", fill: "currentColor" }],
    ],
    chevronDown: [
      ["path", { d: "M4.2 6.2L8 10l3.8-3.8" }],
    ],
    chevronRight: [
      ["path", { d: "M6.2 4.2L10 8l-3.8 3.8" }],
    ],
    graph: [
      ["circle", { cx: "4", cy: "5", r: "1.7" }],
      ["circle", { cx: "12", cy: "4.5", r: "1.7" }],
      ["circle", { cx: "8.2", cy: "11.8", r: "1.9" }],
      ["path", { d: "M5.5 5.8l1.8 4.4M10.8 5.9L9.1 10" }],
    ],
    wave: [
      ["path", { d: "M2 8c2-2 4-2 6 0s4 2 6 0" }],
    ],
    droplet: [
      ["path", { d: "M8 2.5C5.4 5.6 4 7.7 4 9.8a4 4 0 0 0 8 0c0-2.1-1.4-4.2-4-7.3z" }],
    ],
    compass: [
      ["circle", { cx: "8", cy: "8", r: "5.5" }],
      ["path", { d: "M10.2 5.8L9 9l-3.2 1.2L7 7z" }],
    ],
    sun: [
      ["circle", { cx: "8", cy: "8", r: "2.8" }],
      ["path", { d: "M8 2v1.4M8 12.6V14M2 8h1.4M12.6 8H14M3.8 3.8l1 1M11.2 11.2l1 1M12.2 3.8l-1 1M4.8 11.2l-1 1" }],
    ],
    moon: [
      ["path", { d: "M12.6 9.8A5.2 5.2 0 0 1 6.2 3.4a5.3 5.3 0 1 0 6.4 6.4z" }],
    ],
    globe: [
      ["circle", { cx: "8", cy: "8", r: "5.6" }],
      ["path", { d: "M2.6 8c1.8-1 3.6-1 5.4 0s3.6 1 5.4 0" }],
      ["path", { d: "M8 2.4c1.7 1.6 1.7 9.6 0 11.2M8 2.4c-1.7 1.6-1.7 9.6 0 11.2" }],
    ],
    minimize: [
      ["path", { d: "M4 8h8" }],
    ],
    maximize: [
      ["rect", { x: "3.5", y: "3.5", width: "9", height: "9", rx: "1.6" }],
    ],
    restore: [
      ["rect", { x: "3.3", y: "5.5", width: "7.2", height: "7.2", rx: "1.2" }],
      ["path", { d: "M5.5 5.5V3.5h7v7h-2" }],
    ],
    close: [
      ["path", { d: "M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6" }],
    ],
    play: [
      ["path", { d: "M5 3.6l7.4 4.4L5 12.4V3.6z" }],
    ],
    pause: [
      ["path", { d: "M5.5 3.8v8.4M10.5 3.8v8.4" }],
    ],
    prevTrack: [
      ["path", { d: "M3.8 4v8" }],
      ["path", { d: "M12.2 4.2L6.2 8l6 3.8V4.2z" }],
    ],
    nextTrack: [
      ["path", { d: "M12.2 4v8" }],
      ["path", { d: "M3.8 4.2L9.8 8l-6 3.8V4.2z" }],
    ],
    volume: [
      ["path", { d: "M2.8 6.3h2.3l3.1-2.6v8.6L5.1 9.7H2.8V6.3z" }],
      ["path", { d: "M10.6 5.8a3.2 3.2 0 0 1 0 4.4M12.5 4.2a5.5 5.5 0 0 1 0 7.6" }],
    ],
    volumeMuted: [
      ["path", { d: "M2.8 6.3h2.3l3.1-2.6v8.6L5.1 9.7H2.8V6.3z" }],
      ["path", { d: "M10.6 6.2l3.2 3.6M13.8 6.2l-3.2 3.6" }],
    ],
    musicNote: [
      ["path", { d: "M6.5 11.8V4.2l6-1.4v7.4" }],
      ["circle", { cx: "4.8", cy: "11.8", r: "1.7" }],
      ["circle", { cx: "10.8", cy: "10.2", r: "1.7" }],
    ],
    pip: [
      ["rect", { x: "2.2", y: "3", width: "11.6", height: "10", rx: "2" }],
      ["rect", { x: "7.8", y: "7.6", width: "4.6", height: "3.8", rx: "1" }],
    ],
    splitGrid: [
      ["rect", { x: "2.4", y: "2.6", width: "4.8", height: "4.6", rx: "1.2" }],
      ["rect", { x: "8.8", y: "2.6", width: "4.8", height: "4.6", rx: "1.2" }],
      ["rect", { x: "2.4", y: "8.8", width: "4.8", height: "4.6", rx: "1.2" }],
      ["rect", { x: "8.8", y: "8.8", width: "4.8", height: "4.6", rx: "1.2" }],
    ],
  };

  function createSvg(doc, name, size = 16) {
    const shapes = ICONS[name] || ICONS.onde;
    const svg = doc.createElementNS(SVG_NS, "svg");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.5");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    for (const [tag, attrs] of shapes) {
      const node = doc.createElementNS(SVG_NS, tag);
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
      svg.appendChild(node);
    }
    return svg;
  }

  // Conversion Hex -> Teinte OKLCH approximative (0..360) & Chroma pour dériver toute l'interface
  function hexToOklchHue(hex) {
    if (!hex || typeof hex !== "string" || !/^#?[0-9a-fA-F]{6}$/.test(hex.trim())) {
      return { h: 185, cScale: 1 };
    }
    const clean = hex.trim().replace(/^#/, "");
    const sr = parseInt(clean.slice(0, 2), 16) / 255;
    const sg = parseInt(clean.slice(2, 4), 16) / 255;
    const sb = parseInt(clean.slice(4, 6), 16) / 255;

    const toLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    const r = toLin(sr);
    const g = toLin(sg);
    const b = toLin(sb);

    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

    const okA = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
    const okB = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
    const chroma = Math.hypot(okA, okB);
    let hue = (Math.atan2(okB, okA) * 180) / Math.PI;
    if (hue < 0) hue += 360;

    return {
      h: chroma < 0.012 ? 185 : Math.round(hue * 10) / 10,
      cScale: chroma < 0.012 ? 0.25 : 1,
    };
  }

  // Résolveur de vrai favicon en couleur (page-icon: Gecko -> favicon domaine -> globe gris en tout dernier recours)
  function createFaviconNode(doc, url, explicitImgUrl = "") {
    const wrap = doc.createElement("span");
    wrap.className = "onde-fav-wrap";

    const attachFallbackGlobe = () => {
      wrap.textContent = "";
      wrap.classList.add("onde-fav-fallback");
      wrap.appendChild(createSvg(doc, "globe", 16));
    };

    if (url && (url.startsWith("chrome://onde/") || url.startsWith("onde://"))) {
      wrap.appendChild(createSvg(doc, "onde", 16));
      return wrap;
    }

    const candidates = [];
    if (explicitImgUrl && !explicitImgUrl.includes("defaultFavicon")) {
      candidates.push(explicitImgUrl);
    }
    if (url && /^https?:/i.test(url)) {
      candidates.push(`page-icon:${url}`);
      try {
        const host = new URL(url).hostname;
        if (host) {
          candidates.push(`https://www.google.com/s2/favicons?sz=32&domain=${encodeURIComponent(host)}`);
        }
      } catch {}
    }

    if (candidates.length === 0) {
      attachFallbackGlobe();
      return wrap;
    }

    const img = doc.createElement("img");
    img.width = 16;
    img.height = 16;
    img.alt = "";
    img.className = "onde-fav-img";
    let idx = 0;

    const tryNext = () => {
      if (idx >= candidates.length) {
        attachFallbackGlobe();
        return;
      }
      img.src = candidates[idx++];
    };

    img.addEventListener("error", tryNext);
    img.addEventListener("load", () => {
      // Si page-icon renvoie le globe monochrome 16×16 par défaut et qu'on a encore Google s2 en réserve
      if (img.naturalWidth === 0) tryNext();
    });

    wrap.appendChild(img);
    tryNext();
    return wrap;
  }

  global.OndeIcons = {
    ICONS,
    svg: (name, size = 16) => createSvg(global.document, name, size),
    svgForDoc: createSvg,
    hexToOklchHue,
    favicon: (url, explicitImgUrl = "") => createFaviconNode(global.document, url, explicitImgUrl),
    faviconForDoc: createFaviconNode,
  };
})(globalThis);
