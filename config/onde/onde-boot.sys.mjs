// Onde Browser — Module système persistant (onde-boot.sys.mjs)
// Reste actif pendant toute la durée de vie d'Onde et injecte nos scripts UI
// dans chaque fenêtre navigateur (chrome://browser/content/browser.xhtml).

try {
  const { AboutNewTab } = ChromeUtils.importESModule("resource:///modules/AboutNewTab.sys.mjs");
  AboutNewTab.newTabURL = "chrome://onde/content/newtab.html";
} catch {}

const MODULE_URIS = [
  "chrome://onde/content/onde-icons.js",
  "chrome://onde/content/onde-history-graph.js",
  "chrome://onde/content/onde-customize.js",
  "chrome://onde/content/onde-ui.js",
];

function appendUiLog(line) {
  try {
    const env = Cc["@mozilla.org/process/environment;1"].getService(Ci.nsIEnvironment);
    const uiLog = env.get("ONDE_UI_LOG");
    if (!uiLog) return;
    const lf = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
    lf.initWithPath(uiLog);
    const st = Cc["@mozilla.org/network/file-output-stream;1"].createInstance(Ci.nsIFileOutputStream);
    st.init(lf, 0x02 | 0x08 | 0x10, 0o644, 0);
    st.write(line, line.length);
    st.close();
  } catch {}
}

let widevineChecked = false;

function ensureWidevineCdmInstalled() {
  if (widevineChecked) return;
  widevineChecked = true;
  try {
    const env = Cc["@mozilla.org/process/environment;1"].getService(Ci.nsIEnvironment);
    if (env.get("ONDE_UI_LOG")) return; // skip network fetch during headless CI smoke test
    if (!Services.prefs.getBoolPref("media.eme.enabled", true)) return;
    const ver = Services.prefs.getStringPref("media.gmp-widevinecdm.version", "");
    if (ver) return;
    const { GMPInstallManager } = ChromeUtils.importESModule("resource://gre/modules/GMPInstallManager.sys.mjs");
    new GMPInstallManager().simpleCheckAndInstall().catch(() => {});
  } catch {}
}

function injectIntoBrowserWindow(win) {
  if (!win || win.__ondeBootInjected) return;
  win.__ondeBootInjected = true;

  for (const uri of MODULE_URIS) {
    try {
      Services.scriptloader.loadSubScript(uri, win, "UTF-8");
    } catch (err) {
      appendUiLog(`LOAD_ERR(${uri}):${String(err)}\n`);
      console.error("[Onde Boot] Failed loading", uri, err);
    }
  }
  ensureWidevineCdmInstalled();
}

const windowObserver = {
  observe(subject, topic) {
    if (topic === "domwindowopened") {
      subject.addEventListener(
        "load",
        () => {
          try {
            if (subject.location && subject.location.href === "chrome://browser/content/browser.xhtml") {
              if (subject.delayedStartupPromise) {
                subject.delayedStartupPromise.then(() => injectIntoBrowserWindow(subject));
              } else {
                injectIntoBrowserWindow(subject);
              }
            }
          } catch (err) {
            appendUiLog(`OBS_ERR:${String(err)}\n`);
          }
        },
        { once: true }
      );
    }
  },
};

Services.obs.addObserver(windowObserver, "domwindowopened", false);
