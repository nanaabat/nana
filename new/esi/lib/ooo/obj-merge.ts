import { createHash } from "node:crypto";

type ObjGroups = {
  prelude: string[];
  order: string[];
  groups: Map<string, string[]>;
};

function hashLines(lines: string[]): string {
  return createHash("sha256").update(lines.join("\n")).digest("hex");
}

function parseObj(text: string): ObjGroups {
  const lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  const groups = new Map<string, string[]>();
  const order: string[] = [];
  const prelude: string[] = [];
  let current = "__default__";
  let seenGroup = false;
  for (const line of lines) {
    const t = line.trimStart();
    const isGroup = t.startsWith("o ") || t.startsWith("g ");
    if (isGroup) {
      const name = t.slice(2).trim() || "__default__";
      current = name;
      if (!groups.has(current)) {
        groups.set(current, []);
        order.push(current);
      }
      groups.get(current)!.push(line);
      seenGroup = true;
      continue;
    }
    if (!seenGroup) {
      prelude.push(line);
    } else {
      if (!groups.has(current)) {
        groups.set(current, []);
        order.push(current);
      }
      groups.get(current)!.push(line);
    }
  }
  if (!groups.size) {
    groups.set("__default__", lines);
    order.push("__default__");
  }
  return { prelude, order, groups };
}

function changedGroupSet(base: ObjGroups, side: ObjGroups): Set<string> {
  const all = new Set<string>([...base.groups.keys(), ...side.groups.keys()]);
  const changed = new Set<string>();
  for (const g of all) {
    const b = base.groups.get(g) || [];
    const s = side.groups.get(g) || [];
    if (hashLines(b) !== hashLines(s)) changed.add(g);
  }
  return changed;
}

export function tryAutoMergeObj(input: {
  baseText: string;
  leftText: string;
  rightText: string;
}): { ok: boolean; mergedText?: string; note?: string } {
  const base = parseObj(input.baseText);
  const left = parseObj(input.leftText);
  const right = parseObj(input.rightText);

  const leftChanged = changedGroupSet(base, left);
  const rightChanged = changedGroupSet(base, right);
  const overlap = [...leftChanged].filter((g) => rightChanged.has(g));
  if (overlap.length > 0) {
    return { ok: false, note: `Both sides changed same object groups (${overlap.slice(0, 8).join(", ")}).` };
  }

  const finalOrder = [
    ...base.order,
    ...left.order.filter((g) => !base.groups.has(g)),
    ...right.order.filter((g) => !base.groups.has(g) && !left.groups.has(g)),
  ];
  const mergedLines: string[] = [...base.prelude];
  for (const g of finalOrder) {
    let lines = base.groups.get(g) || [];
    if (leftChanged.has(g)) lines = left.groups.get(g) || [];
    if (rightChanged.has(g)) lines = right.groups.get(g) || [];
    if (!lines.length) continue;
    mergedLines.push(...lines);
  }
  return { ok: true, mergedText: mergedLines.join("\n"), note: "Auto-merged OBJ by non-overlapping object groups." };
}

