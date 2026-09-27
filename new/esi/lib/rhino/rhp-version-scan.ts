/** Scan UTF-16LE Ooo.Rhino.rhp bytes for the Dood/Echo setup semver stamp. */

export function compareSemver(a: string, b: string): number {
  const pa = a.split(".").map((x) => parseInt(x, 10));
  const pb = b.split(".").map((x) => parseInt(x, 10));
  for (let i = 0; i < 3; i += 1) {
    const ai = pa[i] ?? 0;
    const bi = pb[i] ?? 0;
    if (ai !== bi) return ai > bi ? 1 : -1;
  }
  return 0;
}

const SEMVER_PATTERNS = [
  /Doud v(1\.\d+\.\d+)/g,
  /Dood v(1\.\d+\.\d+)/g,
  /\[\[\[OOO_RHP:(1\.\d+\.\d+)\]\]\]/g,
  /(?<![0-9])(1\.\d+\.\d+)(?![0-9])/g,
];

function consider(best: string | null, v: string | undefined): string | null {
  if (!v || v === "1.0.0") return best;
  if (!best || compareSemver(v, best) > 0) return v;
  return best;
}

/** UTF-16LE string table entries are often odd-aligned inside a PE; scan both alignments. */
export function readMaxSemverFromRhpBytes(bytes: Buffer): string | null {
  if (!bytes.length) return null;
  let best: string | null = null;

  for (const align of [0, 1] as const) {
    const sliced = align === 0 ? bytes : bytes.subarray(1);
    const evenLen = sliced.length - (sliced.length % 2);
    if (evenLen < 2) continue;
    const text = sliced.subarray(0, evenLen).toString("utf16le");
    for (const re of SEMVER_PATTERNS) {
      re.lastIndex = 0;
      for (const m of text.matchAll(re)) {
        best = consider(best, m[1]);
      }
    }
  }

  // Belt-and-suspenders: raw UTF-16LE needle for the dedicated stamp prefix.
  const prefix = Buffer.from("[[[OOO_RHP:", "utf16le");
  let from = 0;
  while (from <= bytes.length - prefix.length) {
    const idx = bytes.indexOf(prefix, from);
    if (idx < 0) break;
    const after = bytes.subarray(idx + prefix.length, idx + prefix.length + 32);
    const slice = after.toString("utf16le");
    const m = /^(\d+\.\d+\.\d+)/.exec(slice);
    best = consider(best, m?.[1]);
    from = idx + 2;
  }

  return best;
}
