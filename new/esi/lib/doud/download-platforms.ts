/**
 * Doud Desktop Host installers offered on wedoudin.com/get-doud.
 * Client and server safe: no tokens, no URLs. Assets are matched by name
 * pattern so new versions (Doud-0.2.0-…) work without a code change.
 */

export const DOUD_DOWNLOAD_PLATFORMS = [
  "mac-arm64",
  "mac-x64",
  "windows-x64",
  "linux-appimage",
  "linux-deb",
] as const;

export type DoudDownloadPlatform = (typeof DOUD_DOWNLOAD_PLATFORMS)[number];

export type DoudDownloadOs = "mac" | "windows" | "linux";

export type DoudPlatformInfo = {
  id: DoudDownloadPlatform;
  os: DoudDownloadOs;
  label: string;
  detail: string;
  /** Matches release asset names like Doud-0.1.0-mac-arm64.dmg. */
  assetPattern: RegExp;
};

export const DOUD_PLATFORM_INFO: Record<DoudDownloadPlatform, DoudPlatformInfo> = {
  "mac-arm64": {
    id: "mac-arm64",
    os: "mac",
    label: "Mac (Apple chip)",
    detail: "M1, M2, M3, M4 · .dmg",
    assetPattern: /^Doud-[^/]*-mac-arm64\.dmg$/i,
  },
  "mac-x64": {
    id: "mac-x64",
    os: "mac",
    label: "Mac (Intel)",
    detail: "Intel Macs · .dmg",
    assetPattern: /^Doud-[^/]*-mac-x64\.dmg$/i,
  },
  "windows-x64": {
    id: "windows-x64",
    os: "windows",
    label: "Windows",
    detail: "Windows 10 and 11, 64-bit · .exe",
    assetPattern: /^Doud-[^/]*-windows-x64-setup\.exe$/i,
  },
  "linux-appimage": {
    id: "linux-appimage",
    os: "linux",
    label: "Linux (AppImage)",
    detail: "Most distributions, x86_64",
    assetPattern: /^Doud-[^/]*-linux-x86_64\.AppImage$/i,
  },
  "linux-deb": {
    id: "linux-deb",
    os: "linux",
    label: "Linux (.deb)",
    detail: "Debian and Ubuntu, amd64",
    assetPattern: /^Doud-[^/]*-linux-amd64\.deb$/i,
  },
};

/** Accepts the canonical ids plus a few friendly aliases (?platform=windows). */
export function parseDoudDownloadPlatform(raw: string | null | undefined): DoudDownloadPlatform | null {
  const v = (raw ?? "").trim().toLowerCase();
  if (!v) return null;
  if ((DOUD_DOWNLOAD_PLATFORMS as readonly string[]).includes(v)) return v as DoudDownloadPlatform;
  switch (v) {
    case "windows":
    case "win":
    case "win-x64":
      return "windows-x64";
    case "mac":
    case "mac-apple":
    case "mac-arm":
      return "mac-arm64";
    case "mac-intel":
      return "mac-x64";
    case "linux":
    case "appimage":
      return "linux-appimage";
    case "deb":
      return "linux-deb";
    default:
      return null;
  }
}

/** Download link used by the page. Same-origin API route only, never a GitHub URL. */
export function doudDownloadHref(platform: DoudDownloadPlatform): string {
  return `/api/doud/download?platform=${encodeURIComponent(platform)}`;
}

/**
 * Best-guess platform for highlighting the right button.
 * `arch` comes from navigator.userAgentData high-entropy values when available.
 */
export function detectDoudPlatform(
  userAgent: string | null | undefined,
  hints?: { platform?: string | null; architecture?: string | null },
): DoudDownloadPlatform | null {
  const ua = (userAgent ?? "").toLowerCase();
  const platform = (hints?.platform ?? "").toLowerCase();
  const arch = (hints?.architecture ?? "").toLowerCase();

  // Phones and tablets cannot run the Desktop Host.
  if (/iphone|ipad|ipod|android/.test(ua)) return null;

  if (platform.includes("mac") || /macintosh|mac os x/.test(ua)) {
    if (arch === "x86") return "mac-x64";
    // Apple chip is the default for current Macs; Safari reports Intel in the UA either way.
    return "mac-arm64";
  }
  if (platform.includes("win") || /windows nt/.test(ua)) return "windows-x64";
  if (platform.includes("linux") || /linux|x11|ubuntu|debian|fedora/.test(ua)) {
    if (/ubuntu|debian/.test(ua)) return "linux-deb";
    return "linux-appimage";
  }
  return null;
}
