/** Supported Revit release years for Echo setup and plugin downloads. */
export const SUPPORTED_REVIT_VERSIONS = ["2024", "2025", "2026", "2027"] as const;

export type SupportedRevitVersion = (typeof SUPPORTED_REVIT_VERSIONS)[number];

/** Newest first — installers probe installed Revit add-in folders in this order. */
export const REVIT_INSTALL_PROBE_ORDER: readonly SupportedRevitVersion[] = [
  "2027",
  "2026",
  "2025",
  "2024",
];

/** Revit 2024 is .NET Framework; 2025–2026 is .NET 8; 2027+ is .NET 10. */
export const REVIT_NET48_VERSIONS = new Set<SupportedRevitVersion>(["2024"]);
export const REVIT_NET8_VERSIONS = new Set<SupportedRevitVersion>(["2025", "2026"]);
export const REVIT_NET10_VERSIONS = new Set<SupportedRevitVersion>(["2027"]);

export function revitTargetFramework(year: SupportedRevitVersion): "net48" | "net8.0-windows" | "net10.0-windows" {
  if (REVIT_NET48_VERSIONS.has(year)) return "net48";
  if (REVIT_NET10_VERSIONS.has(year)) return "net10.0-windows";
  return "net8.0-windows";
}

export function isSupportedRevitVersion(raw: string): raw is SupportedRevitVersion {
  return (SUPPORTED_REVIT_VERSIONS as readonly string[]).includes(raw);
}

export function parseRevitVersionParam(raw: string | null): SupportedRevitVersion | null {
  const v = raw?.trim();
  return v && isSupportedRevitVersion(v) ? v : null;
}

/** When an exact-year zip is missing, try nearest published build on the same runtime lane. */
export function revitPluginFallbackChain(
  requested: SupportedRevitVersion,
): SupportedRevitVersion[] {
  if (REVIT_NET48_VERSIONS.has(requested)) return ["2024"];
  if (REVIT_NET10_VERSIONS.has(requested)) return ["2027"];
  const net8 = REVIT_INSTALL_PROBE_ORDER.filter((y) => REVIT_NET8_VERSIONS.has(y));
  const idx = net8.indexOf(requested);
  if (idx < 0) return [requested];
  return net8.slice(idx);
}

export function revitEchoSetupFilename(revitYear: SupportedRevitVersion): string {
  return `EchoSetup-Revit-v${REVIT_ECHO_SETUP_VERSION}-rv${revitYear}.cmd`;
}

/** Bump when Revit EchoSetup auth / install behavior changes. */
export const REVIT_ECHO_SETUP_VERSION = "1.1.1";

export function revitSetupVersionKey(year: SupportedRevitVersion): `revit${SupportedRevitVersion}` {
  return `revit${year}`;
}

export function revitEchoSetupVersionPayload() {
  const filenames = Object.fromEntries(
    SUPPORTED_REVIT_VERSIONS.map((year) => [revitSetupVersionKey(year), revitEchoSetupFilename(year)]),
  ) as Record<`revit${SupportedRevitVersion}`, string>;

  const download_urls = Object.fromEntries(
    SUPPORTED_REVIT_VERSIONS.map((year) => [
      revitSetupVersionKey(year),
      `/api/revit/setup?download=auto&version=${year}`,
    ]),
  ) as Record<`revit${SupportedRevitVersion}`, string>;

  return {
    version: REVIT_ECHO_SETUP_VERSION,
    host: "revit",
    engine_profile_id: "OOO-ECHO-r1",
    supported_revit_versions: [...SUPPORTED_REVIT_VERSIONS],
    filenames,
    download_urls,
  };
}
