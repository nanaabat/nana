/* eslint-disable @typescript-eslint/no-var-requires */
const path = require("path");

const publishUrl = process.env.ESI_DESKTOP_RELEASE_PUBLISH_URL || null;
/** Shown as “Verified publisher” in UAC once the installer is Authenticode-signed. */
const publisherFromEnv = process.env.ESI_DESKTOP_PUBLISHER_NAME;
const publisherName =
  publisherFromEnv && String(publisherFromEnv).trim()
    ? [String(publisherFromEnv).trim()]
    : ["Aba, Inc"];
const timestampServer = process.env.ESI_WIN_SIGN_TIMESTAMP_URL || "http://timestamp.digicert.com";

module.exports = {
  appId: "com.esi.desktop",
  /** Display name in UAC / installer; Start menu uses nsis.shortcutName. */
  productName: "Esi Setup",
  asar: true,
  /** Cursor-style: Windows + arch (x64 | ia32 | arm64) + version — e.g. Esi-Windows-x64-Setup-0.7.0.exe */
  artifactName: "Esi-Windows-${arch}-Setup-${version}.${ext}",
  directories: {
    /** Use `ESI_ELECTRON_DIST_DIR` when building x64 + ia32 separately so outputs do not overwrite each other. */
    output: process.env.ESI_ELECTRON_DIST_DIR || "dist",
    buildResources: "build",
  },
  /** Shipped next to the app; main process reads `esi-web-default.json` when env/user override absent. */
  extraResources: [
    {
      from: "build",
      filter: "esi-web-default.json",
      to: ".",
    },
  ],
  /** Branded icon (run `npm run icons:win` to regenerate from build/icon.svg). */
  icon: path.join(__dirname, "build", "icon.ico"),
  files: ["src/main/**/*", "src/renderer/**/*"],
  win: {
    target: ["nsis"],
    /** Actual .exe name in Program Files (no spaces). */
    executableName: "Esi",
    publisherName,
    timeStampServer: timestampServer,
    rfc3161TimeStampServer: timestampServer,
    /**
     * Local/dev rebuilds often lack symlink privilege for winCodeSign darwin stubs.
     * Skip signing + rcedit when no cert is configured so NSIS packaging can finish.
     */
    signAndEditExecutable: Boolean(process.env.CSC_LINK || process.env.WIN_CSC_LINK),
  },
  publish: publishUrl
    ? [
        {
          provider: "generic",
          url: publishUrl,
        },
      ]
    : undefined,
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

