/* eslint-disable @typescript-eslint/no-var-requires */
const fs = require("fs");
const path = require("path");

/**
 * electron-updater requires resources/app-update.yml inside the installed app.
 * That file is only generated when `publish` is set at package time.
 * Runtime still calls setFeedURL() so Desk can follow esi-test vs tryesi + arch.
 */
function resolvePublishUrl() {
  const fromEnv = process.env.ESI_DESKTOP_RELEASE_PUBLISH_URL;
  if (fromEnv && String(fromEnv).trim()) {
    const u = String(fromEnv).trim().replace(/\/+$/, "");
    return u.endsWith("/") ? u : `${u}/`;
  }
  const webBase = String(process.env.ESI_WEB_BASE_URL || "https://tryesi.com").replace(/\/+$/, "");
  // x64 is the default CI target; runtime setFeedURL overrides arch/host.
  return `${webBase}/api/desktop/updates/windows/x64/`;
}

function archFolder(arch) {
  // electron-builder Arch enum: 0=ia32, 1=x64, 2=armv7l, 3=arm64, …
  if (arch === 0 || arch === "ia32") return "ia32";
  if (arch === 3 || arch === "arm64") return "arm64";
  return "x64";
}

const publishUrl = resolvePublishUrl();
/**
 * Authenticode is optional in CI (ESI_WIN_SIGN_* secrets).
 * Never bake publisherName / verifyUpdateCodeSignature unless we are actually signing:
 * otherwise electron-updater rejects OTA downloads of unsigned Setup.exe
 * ("not signed by the application owner: publisherNames: Aba, Inc").
 */
const winSigningConfigured = Boolean(
  (process.env.WIN_CSC_LINK && String(process.env.WIN_CSC_LINK).trim()) ||
    (process.env.CSC_LINK && String(process.env.CSC_LINK).trim())
);
const publisherFromEnv = process.env.ESI_DESKTOP_PUBLISHER_NAME;
const publisherName = winSigningConfigured
  ? publisherFromEnv && String(publisherFromEnv).trim()
    ? [String(publisherFromEnv).trim()]
    : ["Aba, Inc"]
  : undefined;
const timestampServer = process.env.ESI_WIN_SIGN_TIMESTAMP_URL || "http://timestamp.digicert.com";

if (!winSigningConfigured) {
  console.log(
    "[electron-builder] Unsigned Windows build: omitting publisherName and disabling update signature verification."
  );
}

module.exports = {
  appId: "com.esi.desktop",
  /** Display name in UAC / installer; Start menu uses nsis.shortcutName. */
  productName: "Esi",
  /** Cursor-style browser login callback (esi://auth/complete). */
  protocols: [
    {
      name: "Desk",
      schemes: ["esi"],
    },
  ],
  asar: true,
  /** Cursor-style: Windows + arch (x64 | ia32 | arm64) + version, e.g. Esi-Windows-x64-Setup-0.7.0.exe */
  artifactName: "Esi-Windows-${arch}-Setup-${version}.${ext}",
  directories: {
    /** Use `ESI_ELECTRON_DIST_DIR` when building x64 + ia32 separately so outputs do not overwrite each other. */
    output: process.env.ESI_ELECTRON_DIST_DIR || "dist",
    buildResources: "build",
  },
  /** Shipped next to the app; main process reads these from process.resourcesPath when packaged. */
  extraResources: [
    {
      from: "build",
      filter: "esi-web-default.json",
      to: ".",
    },
    {
      from: path.join(__dirname, "build", "icon.ico"),
      to: "icon.ico",
    },
    {
      from: path.join(__dirname, "build", "icon.png"),
      to: "icon.png",
    },
  ],
  /** Branded icon (run `npm run icons:win` to regenerate). */
  icon: path.join(__dirname, "build", "icon.ico"),
  files: ["src/main/**/*", "src/renderer/**/*"],
  win: {
    target: ["nsis"],
    icon: path.join(__dirname, "build", "icon.ico"),
    /** Actual .exe name in Program Files (no spaces). */
    executableName: "Esi",
    ...(publisherName ? { publisherName } : {}),
    /** Only enforce Authenticode on OTA when this build is signed. */
    verifyUpdateCodeSignature: winSigningConfigured,
    timeStampServer: timestampServer,
    rfc3161TimeStampServer: timestampServer,
    /**
     * Always embed icon + version metadata into Esi.exe (taskbar / Explorer).
     * Authenticode signing still only runs when CSC_LINK / WIN_CSC_LINK is set.
     */
    signAndEditExecutable: true,
  },
  /** Always set so electron-builder writes resources/app-update.yml (OTA requires this file). */
  publish: [
    {
      provider: "generic",
      url: publishUrl,
    },
  ],
  /**
   * Belt-and-suspenders: if publish metadata was skipped for any reason, still write
   * app-update.yml so installed Desk does not hit ENOENT on Check for updates.
   */
  afterPack: async (context) => {
    const resourcesDir = path.join(context.appOutDir, "resources");
    const ymlPath = path.join(resourcesDir, "app-update.yml");
    if (fs.existsSync(ymlPath)) return;
    fs.mkdirSync(resourcesDir, { recursive: true });
    const webBase = String(process.env.ESI_WEB_BASE_URL || "https://tryesi.com").replace(/\/+$/, "");
    const folder = archFolder(context.arch);
    const url = `${webBase}/api/desktop/updates/windows/${folder}/`;
    const body = [
      "provider: generic",
      `url: ${url}`,
      "updaterCacheDirName: esi-updater",
      "",
    ].join("\n");
    fs.writeFileSync(ymlPath, body, "utf8");
    console.log(`[electron-builder] wrote missing ${path.relative(context.appOutDir, ymlPath)}`);
  },
  nsis: {
    oneClick: false,
    /** NSIS 3 treats some includes as warnings; CI fails if those become errors. */
    warningsAsErrors: false,
    /** Unicode NSIS so UTF-8 license text (with BOM from prep-license) displays correctly. */
    unicode: true,
    perMachine: false,
    shortcutName: "Esi",
    uninstallDisplayName: "Esi",
    allowToChangeInstallationDirectory: true,
    /** Start Menu: Programs / Esi / shortcut — easier to find in Start search. */
    menuCategory: "Esi",
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    /** Same folder as installer.nsh: PATH + uninstall cleanup. */
    include: path.join(__dirname, "installer.nsh"),
    /** First page explains x64 vs ia32 + shared legal text (see scripts/prep-license.cjs). */
    license: path.join(__dirname, "build", "license-installer.txt"),
  },
};
