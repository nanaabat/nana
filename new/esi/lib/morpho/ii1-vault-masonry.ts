/**
 * II.I profile Vault pin masonry (Pinterest-style).
 * Default: pack into two columns by shortest height.
 * Sometimes insert a full-width "line" (equal strip or one spanning pin).
 */

export type VaultMasonryAspect = "portrait" | "tall" | "square" | "wide";

export type VaultMasonryItemInput = {
  id: string;
  /** Relative height weight for shortest-column packing (portrait > square > wide). */
  heightWeight?: number;
  aspect?: VaultMasonryAspect;
};

export type VaultMasonryCell = {
  id: string;
  aspect: VaultMasonryAspect;
  heightWeight: number;
};

export type VaultMasonryTwosBlock = {
  kind: "twos";
  columns: [VaultMasonryCell[], VaultMasonryCell[]];
};

export type VaultMasonryLineBlock = {
  kind: "line";
  /** Equal-width strip (3–4) or a single full-bleed pin. */
  mode: "strip" | "span";
  cells: VaultMasonryCell[];
};

export type VaultMasonryBlock = VaultMasonryTwosBlock | VaultMasonryLineBlock;

const ASPECT_WEIGHT: Record<VaultMasonryAspect, number> = {
  tall: 1.45,
  portrait: 1.2,
  square: 1,
  wide: 0.72,
};

/** Stable pseudo-random in [0, 1) from id + salt. */
export function vaultMasonryHash01(id: string, salt = 0): number {
  let h = (salt * 2654435761) >>> 0;
  for (let i = 0; i < id.length; i++) {
    h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
  }
  return (h >>> 0) / 0xffffffff;
}

export function vaultMasonryAspectForId(id: string): VaultMasonryAspect {
  const r = vaultMasonryHash01(id, 1);
  if (r < 0.18) return "tall";
  if (r < 0.55) return "portrait";
  if (r < 0.78) return "square";
  return "wide";
}

function toCell(input: VaultMasonryItemInput): VaultMasonryCell {
  const aspect = input.aspect ?? vaultMasonryAspectForId(input.id);
  const heightWeight = input.heightWeight ?? ASPECT_WEIGHT[aspect];
  return { id: input.id, aspect, heightWeight };
}

/**
 * Every ~8 items after the first pair, insert a line block.
 * Strip (3–4 equal) is preferred; rare single span for variety.
 */
function shouldInsertLine(index: number, remaining: number, id: string): boolean {
  if (index < 2 || remaining < 3) return false;
  // Cadence: around every 7–9 pins, gated by hash so layout is stable per id set.
  if (index % 8 !== 0) return false;
  return vaultMasonryHash01(id, 3) > 0.22;
}

function lineModeAndCount(id: string, remaining: number): { mode: "strip" | "span"; count: number } {
  const r = vaultMasonryHash01(id, 5);
  if (r < 0.14 && remaining >= 1) return { mode: "span", count: 1 };
  const prefer4 = remaining >= 4 && r > 0.55;
  return { mode: "strip", count: prefer4 ? 4 : Math.min(3, remaining) };
}

/**
 * Pack vault pins into twos (shortest-column) with occasional full-width lines.
 */
export function packVaultMasonry(items: VaultMasonryItemInput[]): VaultMasonryBlock[] {
  const cells = items.map(toCell);
  const blocks: VaultMasonryBlock[] = [];
  let i = 0;

  while (i < cells.length) {
    const remaining = cells.length - i;
    if (shouldInsertLine(i, remaining, cells[i].id)) {
      const { mode, count } = lineModeAndCount(cells[i].id, remaining);
      blocks.push({
        kind: "line",
        mode,
        cells: cells.slice(i, i + count),
      });
      i += count;
      continue;
    }

    // Consume a run of "twos" until the next line cadence (or end).
    const left: VaultMasonryCell[] = [];
    const right: VaultMasonryCell[] = [];
    let leftH = 0;
    let rightH = 0;
    const runStart = i;

    while (i < cells.length) {
      const rem = cells.length - i;
      if (i > runStart && shouldInsertLine(i, rem, cells[i].id)) break;
      const cell = cells[i];
      if (leftH <= rightH) {
        left.push(cell);
        leftH += cell.heightWeight;
      } else {
        right.push(cell);
        rightH += cell.heightWeight;
      }
      i += 1;
    }

    if (left.length > 0 || right.length > 0) {
      blocks.push({ kind: "twos", columns: [left, right] });
    }
  }

  return blocks;
}

/** Flat ordered ids for tests / a11y. */
export function flattenVaultMasonryIds(blocks: VaultMasonryBlock[]): string[] {
  const out: string[] = [];
  for (const block of blocks) {
    if (block.kind === "line") {
      for (const c of block.cells) out.push(c.id);
    } else {
      const [left, right] = block.columns;
      const max = Math.max(left.length, right.length);
      for (let i = 0; i < max; i++) {
        if (left[i]) out.push(left[i].id);
        if (right[i]) out.push(right[i].id);
      }
    }
  }
  return out;
}
