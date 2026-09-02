/**
 * Owner pin for the Yours ladder (X-style pinned post).
 * Device-local until a durable column ships; keyed by viewer user id or handle.
 */

const PREFIX = "esi-ii1-yours-pin:";

export function yoursPinStorageKey(ownerKey: string): string {
  const key = ownerKey.trim().replace(/^@/, "").toLowerCase();
  return `${PREFIX}${key || "self"}`;
}

export function readYoursPinnedLineId(ownerKey: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(yoursPinStorageKey(ownerKey));
    const id = (raw ?? "").trim();
    return id || null;
  } catch {
    return null;
  }
}

export function writeYoursPinnedLineId(ownerKey: string, lineId: string | null): void {
  if (typeof window === "undefined") return;
  try {
    const key = yoursPinStorageKey(ownerKey);
    if (!lineId) {
      window.localStorage.removeItem(key);
      return;
    }
    window.localStorage.setItem(key, lineId.trim());
  } catch {
    /* private mode */
  }
}

/** Put the pinned Line first; leave relative order of the rest. */
export function sortLinesWithYoursPin<T extends { id: string }>(
  lines: T[],
  pinnedLineId: string | null,
): T[] {
  if (!pinnedLineId) return lines;
  const pin = lines.find((l) => l.id === pinnedLineId);
  if (!pin) return lines;
  return [pin, ...lines.filter((l) => l.id !== pinnedLineId)];
}
