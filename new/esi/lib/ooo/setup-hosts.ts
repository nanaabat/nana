/**
 * OOO Setup host scope: all CAD apps vs one selected CAD host.
 * @see ooo/docs/ooo-setup-architecture.md
 */

export const OOO_SETUP_HOST_SCOPES = ["all", "rhino", "revit", "illustrator"] as const;

export type OooSetupHostsScope = (typeof OOO_SETUP_HOST_SCOPES)[number];

/** Live CAD hosts that OOO Setup can install today (matches Echo host lanes). */
export const OOO_SETUP_LIVE_HOSTS = ["rhino", "revit", "illustrator"] as const;

export type OooSetupLiveHost = (typeof OOO_SETUP_LIVE_HOSTS)[number];

export function isOooSetupHostsScope(value: string): value is OooSetupHostsScope {
  return (OOO_SETUP_HOST_SCOPES as readonly string[]).includes(value);
}

export function isOooSetupLiveHost(value: string): value is OooSetupLiveHost {
  return (OOO_SETUP_LIVE_HOSTS as readonly string[]).includes(value);
}

/**
 * Parse `hosts` query param. Unknown values fall back to `all`
 * (never silently coerce to rhino-only).
 */
export function parseOooSetupHosts(raw: string | null | undefined): OooSetupHostsScope {
  const trimmed = (raw ?? "").trim().toLowerCase();
  if (!trimmed) return "all";
  if (isOooSetupHostsScope(trimmed)) return trimmed;
  return "all";
}

export function oooSetupHostsLabel(hosts: OooSetupHostsScope): string {
  switch (hosts) {
    case "all":
      return "all CAD apps";
    case "rhino":
      return "Rhino";
    case "revit":
      return "Revit";
    case "illustrator":
      return "Illustrator";
  }
}
