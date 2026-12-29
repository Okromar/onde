// Onde Browser v0.9.1 — Assistant animé de premier lancement « Brume & Marée »
// Chaque choix applique le style OKLCH en direct sur tout le navigateur et sur les vagues d'arrière-plan.

(function () {
  const Services = window.Services || globalThis.Services;
  const Icons = window.OndeIcons;
  const SVG_NS = "http://www.w3.org/2000/svg";

  const TOTAL_STEPS = 5;
  const DEFAULT_SWATCH_NAMES = new Set([
    "Céladon", "Océan", "Iris", "Sauge", "Corail", "Pierre chaude",
    "Principal", "Espace 1"
  ]);
  const ENGINE_LABELS = {
    google: "Google",
    ddg: "DuckDuckGo",
    qwant: "Qwant",
    wiki: "Wikipédia",
  };
  const THEME_LABELS = {
    light: "Brume d'Aube (clair)",
    dark: "Marée de Nuit (sombre)",
    auto: "Automatique",
  };

  let currentStep = 0;
  let initialWaveEntranceDone = false;

  function getBrowserWin() {
    try {
      return Services?.wm?.getMostRecentWindow("navigator:browser") || null;
    } catch {
      return null;
    }
  }

  function getCfg() {
    const bwin = getBrowserWin();
    if (bwin?.OndeCustomizer) return bwin.OndeCustomizer.getConfig();
    try {
      const raw = Services?.prefs?.getStringPref("onde.styleConfig", "") || "";
      if (raw) return JSON.parse(raw);
    } catch {}
    return {
      themeMode: "light",
      sidebarPosition: "left",
      density: "normal",
      tabStyle: "pebble",
      urlbarStyle: "pill",
      animSpeed: "normal",
      animations: true,
      waveShape: "tide",
      waveLayers: 4,
      animateWaves: false,
      defaultEngine: "google",
      showClock: false,
      showLogo: true,
      showSearch: true,
      showShortcuts: true,
    };
  }

  function updateCfg(patch) {
    const bwin = getBrowserWin();
    if (bwin?.OndeCustomizer) {
      bwin.OndeCustomizer.saveConfig(patch);
    } else if (Services?.prefs) {
      const next = Object.assign({}, getCfg(), patch);
      Services.prefs.setStringPref("onde.styleConfig", JSON.stringify(next));
    }
    refreshUI(false);
  }

  function getWorkspaces() {
    const bwin = getBrowserWin();
    if (bwin?.OndeUI) return bwin.OndeUI.getWorkspaces();
    try {
      const raw = Services?.prefs?.getStringPref("onde.workspaces", "") || "";
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [{ id: "principal", name: "Céladon", icon: "onde", color: "#0d9488" }];
  }

  function getActiveWorkspace() {
    const bwin = getBrowserWin();
    if (bwin?.OndeUI?.getActiveWorkspace) return bwin.OndeUI.getActiveWorkspace();
    return getWorkspaces()[0];
  }

  function updateActiveSpace(patch) {
    const bwin = getBrowserWin();
    if (bwin?.OndeUI?.updateActiveWorkspace) {
      bwin.OndeUI.updateActiveWorkspace(patch);
    } else if (Services?.prefs) {
      const list = getWorkspaces();
      Object.assign(list[0], patch);
      Services.prefs.setStringPref("onde.workspaces", JSON.stringify(list));
    }
    refreshUI(false);
  }

  function getCompactMode() {
    const bwin = getBrowserWin();
    if (bwin?.OndeUI?.getCompactMode) return bwin.OndeUI.getCompactMode();
    try {
      return Services?.prefs?.getBoolPref("onde.compactMode", false) || false;
    } catch {
      return false;
    }
  }

  function setCompactMode(enabled) {
    const bwin = getBrowserWin();
    if (bwin?.OndeUI?.setCompactMode) {
      bwin.OndeUI.setCompactMode(enabled);
    } else if (Services?.prefs) {
      Services.prefs.setBoolPref("onde.compactMode", !!enabled);
    }
    refreshUI(false);
  }

  function resolveIsDark(themeMode) {
    if (themeMode === "dark") return true;
    if (themeMode === "auto") {
      try {
        return window.matchMedia("(prefers-color-scheme: dark)").matches;
      } catch {
        return false;
      }
    }
    return false;
  }

  function renderWaves(cfg, ws, animateEntrance) {
    const host = document.getElementById("wv-waves");
    if (!host) return;

    const isDark = resolveIsDark(cfg.themeMode || "light");
    const { h: hue, cScale } = Icons?.hexToOklchHue
      ? Icons.hexToOklchHue(ws?.color || "#0d9488")
      : { h: 185, cScale: 1 };

    let svg = host.querySelector("svg");
    if (!svg) {
      svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("viewBox", "0 0 1200 800");
      svg.setAttribute("preserveAspectRatio", "none");
      host.appendChild(svg);
    }
    svg.textContent = "";

    const shape = cfg.waveShape || "tide";
    const layers = Math.max(3, Math.min(6, Number(cfg.waveLayers) || 4));

    for (let i = 0; i < layers; i++) {
      const t = i / Math.max(1, layers - 1);
      const baseY = Math.round(330 + t * 310);
      let d = "";

      if (shape === "crest") {
        const peakY = Math.round(160 + t * 295);
        const rightY = Math.round(270 + t * 305);
        d = `M 0,${baseY} C 340,${baseY + 12} 635,${peakY} 840,${peakY} C 990,${peakY} 1100,${rightY} 1200,${rightY} L 1200,800 L 0,800 Z`;
      } else if (shape === "swell") {
        const amp = 48 - i * 5;
        const phase = i % 2 === 0 ? 1 : -1;
        d = `M 0,${baseY} C 300,${baseY - amp * phase} 600,${baseY + amp * phase} 900,${baseY - amp * phase * 0.8} C 1060,${baseY - amp * phase * 0.4} 1140,${baseY} 1200,${baseY + 14} L 1200,800 L 0,800 Z`;
      } else {
        if (i % 2 === 0) {
          d = `M 0,${baseY - 35} C 290,${baseY - 115} 580,${baseY + 95} 890,${baseY + 15} C 1045,${baseY - 25} 1135,${baseY - 65} 1200,${baseY - 82} L 1200,800 L 0,800 Z`;
        } else {
          d = `M 0,${baseY + 25} C 235,${baseY + 80} 510,${baseY - 95} 830,${baseY - 60} C 1015,${baseY - 40} 1120,${baseY + 20} 1200,${baseY + 48} L 1200,800 L 0,800 Z`;
        }
      }

      const L = isDark
        ? (0.34 - t * 0.18).toFixed(3)
        : (0.80 - t * 0.35).toFixed(3);
      const C = ((isDark ? 0.052 : 0.068) * cScale).toFixed(3);
      const alpha = shape === "tide" ? (0.34 + t * 0.34).toFixed(2) : "0.86";

      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", d);
      path.setAttribute("fill", `oklch(${L} ${C} ${hue} / ${alpha})`);
      path.setAttribute("class", animateEntrance ? "wv-layer wv-layer-enter" : "wv-layer");
      if (animateEntrance) {
        path.style.setProperty("--delay", `${i * 75}ms`);
      }
      svg.appendChild(path);
    }

    if (animateEntrance) {
      window.setTimeout(() => {
        host.querySelectorAll(".wv-layer-enter").forEach((el) => el.classList.remove("wv-layer-enter"));
      }, 850);
    }
  }

  function bindChoiceGroup(containerId, selector, currentVal, onSelect) {
    const wrap = document.getElementById(containerId);
    if (!wrap) return;
    wrap.querySelectorAll(selector).forEach((btn) => {
      btn.setAttribute("data-active", String(btn.dataset.val) === String(currentVal) ? "true" : "false");
      if (!btn.__wvBound) {
        btn.__wvBound = true;
        btn.addEventListener("click", () => onSelect(btn.dataset.val));
      }
    });
  }

  function bindSwitch(id, checked, onToggle) {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.setAttribute("aria-checked", checked ? "true" : "false");
    if (!btn.__wvBound) {
      btn.__wvBound = true;
      btn.addEventListener("click", () => {
        const next = btn.getAttribute("aria-checked") !== "true";
        btn.setAttribute("aria-checked", next ? "true" : "false");
        onToggle(next);
      });
    }
  }

  function updateSummary(cfg, ws) {
    const summary = document.getElementById("wv-summary");
    if (!summary) return;
    const selectedSpaces = Array.from(document.querySelectorAll("#wv-spaces .wv-space[aria-pressed='true']"))
      .map((b) => b.dataset.name);
    const totalSpaces = 1 + selectedSpaces.length;
    const spaceNames = [ws?.name || "Céladon"].concat(selectedSpaces).join(", ");
    const themeLabel = THEME_LABELS[cfg.themeMode || "light"] || THEME_LABELS.light;
    const sideLabel = cfg.sidebarPosition === "right" ? "barre à droite" : "barre à gauche";
    const engineLabel = ENGINE_LABELS[cfg.defaultEngine || "google"] || "Google";
    summary.textContent = `Résumé : ${themeLabel} · ${sideLabel} · recherche ${engineLabel} · ${totalSpaces} espace${totalSpaces > 1 ? "s" : ""} (${spaceNames}).`;
  }

  function refreshUI(firstLoad) {
    const cfg = getCfg();
    const ws = getActiveWorkspace();
    const isDark = resolveIsDark(cfg.themeMode || "light");
    const root = document.documentElement;

    root.setAttribute("data-theme", isDark ? "dark" : "light");
    root.setAttribute("data-anim-speed", cfg.animSpeed || "normal");
    document.body.setAttribute("data-animate-waves", cfg.animateWaves ? "true" : "false");

    const { h, cScale } = Icons?.hexToOklchHue
      ? Icons.hexToOklchHue(ws?.color || "#0d9488")
      : { h: 185, cScale: 1 };
    root.style.setProperty("--space-h", String(h));
    root.style.setProperty("--space-c", String(cScale));

    renderWaves(cfg, ws, !!firstLoad && !initialWaveEntranceDone);
    if (firstLoad) initialWaveEntranceDone = true;

    // Étape 2 : Ambiance & couleur
    bindChoiceGroup("seg-theme", ".wv-card", cfg.themeMode || "light", (v) => updateCfg({ themeMode: v }));

    const activeColor = (ws?.color || "#0d9488").toLowerCase();
    let matchedPreset = false;
    const swatchesWrap = document.getElementById("wv-swatches");
    if (swatchesWrap) {
      swatchesWrap.querySelectorAll(".wv-swatch[data-color]").forEach((sw) => {
        const isMatch = (sw.dataset.color || "").toLowerCase() === activeColor;
        if (isMatch) matchedPreset = true;
        sw.setAttribute("data-active", isMatch ? "true" : "false");
        if (!sw.__wvBound) {
          sw.__wvBound = true;
          sw.addEventListener("click", () => {
            const cur = getActiveWorkspace();
            const patch = { color: sw.dataset.color };
            if (!cur?.name || DEFAULT_SWATCH_NAMES.has(cur.name)) {
              patch.name = sw.dataset.name || "Céladon";
            }
            updateActiveSpace(patch);
          });
        }
      });
    }

    const customSwatch = document.getElementById("wv-custom-swatch");
    const colorInput = document.getElementById("wv-color-input");
    if (customSwatch && colorInput) {
      colorInput.value = /^#[0-9a-f]{6}$/i.test(activeColor) ? activeColor : "#0d9488";
      customSwatch.setAttribute("data-active", matchedPreset ? "false" : "true");
      if (!matchedPreset) {
        customSwatch.style.setProperty("--sw", activeColor);
      } else {
        customSwatch.style.removeProperty("--sw");
      }
      if (!colorInput.__wvBound) {
        colorInput.__wvBound = true;
        colorInput.addEventListener("input", () => {
          updateActiveSpace({ color: colorInput.value });
        });
      }
    }

    const nameInput = document.getElementById("wv-space-name");
    if (nameInput) {
      if (document.activeElement !== nameInput) {
        nameInput.value = ws?.name || "Céladon";
      }
      if (!nameInput.__wvBound) {
        nameInput.__wvBound = true;
        nameInput.addEventListener("input", () => {
          const val = nameInput.value.trim();
          if (val) updateActiveSpace({ name: val });
        });
      }
    }

    // Étape 3 : Disposition & style
    const compact = getCompactMode();
    bindChoiceGroup("seg-side", ".wv-seg-btn", cfg.sidebarPosition || "left", (v) => updateCfg({ sidebarPosition: v }));
    bindChoiceGroup("seg-density", ".wv-seg-btn", cfg.density || "normal", (v) => updateCfg({ density: v }));
    bindChoiceGroup("seg-tabstyle", ".wv-seg-btn", cfg.tabStyle || "pebble", (v) => updateCfg({ tabStyle: v }));
    bindChoiceGroup("seg-urlbar", ".wv-seg-btn", cfg.urlbarStyle || "pill", (v) => updateCfg({ urlbarStyle: v }));
    bindChoiceGroup("seg-anim", ".wv-seg-btn", cfg.animSpeed || "normal", (v) => {
      updateCfg({ animSpeed: v, animations: v !== "off" });
    });
    bindSwitch("sw-compact", compact, (checked) => setCompactMode(checked));

    const preview = document.getElementById("wv-preview");
    if (preview) {
      preview.setAttribute("data-side", cfg.sidebarPosition || "left");
      preview.setAttribute("data-compact", compact ? "true" : "false");
      preview.setAttribute("data-tabstyle", cfg.tabStyle || "pebble");
      preview.setAttribute("data-urlbar", cfg.urlbarStyle || "pill");
    }

    // Étape 4 : Page d'accueil & recherche
    bindChoiceGroup("seg-wave-shape", ".wv-seg-btn", cfg.waveShape || "tide", (v) => updateCfg({ waveShape: v }));
    bindChoiceGroup("seg-wave-layers", ".wv-seg-btn", String(cfg.waveLayers || 4), (v) => updateCfg({ waveLayers: Number(v) }));
    bindChoiceGroup("seg-engine", ".wv-seg-btn", cfg.defaultEngine || "google", (v) => updateCfg({ defaultEngine: v }));
    bindSwitch("sw-anim-waves", !!cfg.animateWaves, (v) => updateCfg({ animateWaves: v }));
    bindSwitch("sw-clock", !!cfg.showClock, (v) => updateCfg({ showClock: v }));
    bindSwitch("sw-logo", cfg.showLogo !== false, (v) => updateCfg({ showLogo: v }));
    bindSwitch("sw-search", cfg.showSearch !== false, (v) => updateCfg({ showSearch: v }));
    bindSwitch("sw-shortcuts", cfg.showShortcuts !== false, (v) => updateCfg({ showShortcuts: v }));

    // Étape 5 : Résumé
    updateSummary(cfg, ws);
  }

  function setStep(idx) {
    currentStep = Math.max(0, Math.min(TOTAL_STEPS - 1, idx));

    document.querySelectorAll("#wv-stage .wv-step").forEach((sec) => {
      const s = Number(sec.dataset.step);
      if (s < currentStep) sec.setAttribute("data-state", "before");
      else if (s === currentStep) sec.setAttribute("data-state", "current");
      else sec.setAttribute("data-state", "after");
    });

    const dotsWrap = document.getElementById("wv-dots");
    if (dotsWrap) {
      dotsWrap.querySelectorAll(".wv-dot").forEach((dot) => {
        const s = Number(dot.dataset.step);
        dot.setAttribute("data-active", s === currentStep ? "true" : "false");
        dot.setAttribute("data-done", s < currentStep ? "true" : "false");
      });
    }

    const backBtn = document.getElementById("wv-back");
    if (backBtn) backBtn.hidden = currentStep === 0;

    const skipBtn = document.getElementById("wv-skip");
    if (skipBtn) skipBtn.hidden = currentStep === TOTAL_STEPS - 1;

    const stepLabel = document.getElementById("wv-step-label");
    if (stepLabel) stepLabel.textContent = `Étape ${currentStep + 1} sur ${TOTAL_STEPS}`;

    const nextBtn = document.getElementById("wv-next");
    if (nextBtn) {
      if (currentStep === 0) nextBtn.textContent = "Commencer";
      else if (currentStep === TOTAL_STEPS - 1) nextBtn.textContent = "Ouvrir Onde";
      else nextBtn.textContent = "Suivant";
    }

    const shell = document.getElementById("wv-shell");
    if (shell && currentStep === 0) {
      shell.setAttribute("aria-labelledby", "wv-title-1");
    }
  }

  function finishOnboarding(createSelectedSpaces) {
    const bwin = getBrowserWin();

    if (createSelectedSpaces) {
      const existingNames = new Set(getWorkspaces().map((w) => (w.name || "").toLowerCase()));
      const toCreate = Array.from(document.querySelectorAll("#wv-spaces .wv-space[aria-pressed='true']"));
      toCreate.forEach((btn) => {
        const name = btn.dataset.name || "";
        if (!name || existingNames.has(name.toLowerCase())) return;
        existingNames.add(name.toLowerCase());
        if (bwin?.OndeUI?.createWorkspace) {
          bwin.OndeUI.createWorkspace({
            name,
            color: btn.dataset.color || "#0d9488",
            iconName: btn.dataset.icon || "onde",
          });
        }
      });
    }

    try {
      Services?.prefs?.setBoolPref("onde.onboardingCompleted", true);
    } catch {}

    const cfg = getCfg();
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const waitMs = reducedMotion || cfg.animSpeed === "off" ? 0 : 240;

    document.body.setAttribute("data-leaving", "true");
    window.setTimeout(() => {
      window.location.href = "chrome://onde/content/newtab.html";
    }, waitMs);
  }

  function init() {
    const brandMark = document.getElementById("wv-brand-mark");
    if (brandMark && Icons) {
      brandMark.textContent = "";
      brandMark.appendChild(Icons.svg("onde", 16));
    }

    // Espaces suggérés à l'étape 5
    const spacesWrap = document.getElementById("wv-spaces");
    if (spacesWrap) {
      const existingNames = new Set(getWorkspaces().map((w) => (w.name || "").toLowerCase()));
      spacesWrap.querySelectorAll(".wv-space").forEach((btn) => {
        if (existingNames.has((btn.dataset.name || "").toLowerCase())) {
          btn.setAttribute("aria-pressed", "true");
        }
        btn.addEventListener("click", () => {
          const next = btn.getAttribute("aria-pressed") !== "true";
          btn.setAttribute("aria-pressed", next ? "true" : "false");
          updateSummary(getCfg(), getActiveWorkspace());
        });
      });
    }

    // Importation en un clic depuis un autre navigateur
    const importBtn = document.getElementById("wv-import-btn");
    if (importBtn) {
      importBtn.addEventListener("click", () => {
        const bwin = getBrowserWin();
        try {
          if (bwin?.MigrationUtils?.showMigrationWizard) {
            bwin.MigrationUtils.showMigrationWizard(bwin, {});
            return;
          }
        } catch {}
        try {
          bwin?.openTrustedLinkIn?.("about:preferences#general", "tab");
        } catch {}
      });
    }

    // Navigation entre étapes
    document.getElementById("wv-start")?.addEventListener("click", () => setStep(1));
    document.getElementById("wv-quick")?.addEventListener("click", () => finishOnboarding(false));
    document.getElementById("wv-skip")?.addEventListener("click", () => finishOnboarding(false));
    document.getElementById("wv-back")?.addEventListener("click", () => setStep(currentStep - 1));
    document.getElementById("wv-next")?.addEventListener("click", () => {
      if (currentStep >= TOTAL_STEPS - 1) finishOnboarding(true);
      else setStep(currentStep + 1);
    });

    document.querySelectorAll("#wv-dots .wv-dot").forEach((dot) => {
      dot.addEventListener("click", () => setStep(Number(dot.dataset.step) || 0));
    });

    window.addEventListener("keydown", (e) => {
      if (e.target && e.target.tagName === "INPUT") {
        if (e.key === "Enter") e.target.blur();
        return;
      }
      if (e.altKey && e.key === "ArrowRight" && currentStep < TOTAL_STEPS - 1) {
        e.preventDefault();
        setStep(currentStep + 1);
      } else if (e.altKey && e.key === "ArrowLeft" && currentStep > 0) {
        e.preventDefault();
        setStep(currentStep - 1);
      }
    });

    refreshUI(true);
    setStep(0);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
