/**
 * Named OOO bundle ids: `OOO-<NAME>-r<revision>`.
 * Revision is monotonic per bundle code; independent of module majors (MAP can be v2 while PTR stays v1).
 *
 * @see docs/ooo-bundle-revisioning.md
 */

/** Format canonical bundle instance id for APIs and config files. */
export function formatOOOBundleRevisionId(bundleCode: string, revision: number): string {
  const normalized = bundleCode.startsWith("OOO-") ? bundleCode : `OOO-${bundleCode}`;
  return `${normalized}-r${revision}`;
}

/** Parse `OOO-ECHO-r12` → { code: "OOO-ECHO", revision: 12 } or null. */
export function parseOOOBundleRevisionId(id: string): { code: string; revision: number } | null {
  const m = /^OOO-([A-Z]+)-r(\d+)$/i.exec(id.trim());
  if (!m) return null;
  return { code: `OOO-${m[1].toUpperCase()}`, revision: parseInt(m[2], 10) };
}
