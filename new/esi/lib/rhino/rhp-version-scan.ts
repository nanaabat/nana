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

export function readMaxSemverFromRhpBytes(bytes: Buffer): string | null {
  if (!bytes.length) return null;
  const text = bytes.toString("utf16le");
  let best: string | null = null;
  const patterns = [
    /Dood v(1\.\d+\.\d+)/g,
    /\[\[\[OOO_RHP:(1\.\d+\.\d+)\]\]\]/g,
    /(?<![0-9])(1\.\d+\.\d+)(?![0-9])/g,
  ];
  for (const re of patterns) {
    for (const m of text.matchAll(re)) {
      const v = m[1];
      if (!v || v === "1.0.0") continue;
      if (!best || compareSemver(v, best) > 0) best = v;
    }
  }
  return best;
}
