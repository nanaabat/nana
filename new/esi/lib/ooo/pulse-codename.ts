/**
 * Designer-facing **pulse** codenames: which pillars moved in a release → memorable name.
 * Machine contracts stay `OOO-*-<major>`; this layer is for UI, release notes, and “what changed?”
 *
 * @see docs/ooo-pulse-codenames.md
 */

export const OOO_PULSE_PILLARS = ["fs", "commit", "map", "ptr", "merge"] as const;
export type OOOPulsePillar = (typeof OOO_PULSE_PILLARS)[number];

export type OOOPulseResolution = {
  /** Short name for banners / release titles */
  codename: string;
  /** Subtitle for tooltips */
  tagline: string;
  /** How the name was chosen */
  match: "anchor" | "fallback";
};

function keySet(keys: readonly OOOPulsePillar[]): Set<OOOPulsePillar> {
  return new Set(keys);
}

function sameSet(a: Set<OOOPulsePillar>, b: readonly OOOPulsePillar[]): boolean {
  if (a.size !== b.length) return false;
  for (const x of b) if (!a.has(x)) return false;
  return true;
}

function hasAll(a: Set<OOOPulsePillar>, xs: readonly OOOPulsePillar[]): boolean {
  return xs.every((x) => a.has(x));
}

/**
 * Given the set of pillars that **bumped** in this deploy, return a fun codename + line.
 * Most specific **anchor** rules win first; unknown combos get a clear fallback with pillar list.
 */
export function resolveOOOPulseCodename(bumped: ReadonlySet<OOOPulsePillar>): OOOPulseResolution {
  if (bumped.size === 0) {
    return {
      codename: "Still",
      tagline: "No OOO pillar majors bumped — patch or docs only.",
      match: "fallback",
    };
  }

  const b = new Set(bumped);

  // --- Anchors (most specific first) ---
  if (sameSet(b, ["fs", "commit", "map", "ptr", "merge"])) {
    return {
      codename: "Echo",
      tagline: "Full spine moved — file, commit, map, pointers, merge together.",
      match: "anchor",
    };
  }

  if (sameSet(b, ["fs", "commit", "map", "ptr"])) {
    return {
      codename: "Echo Core",
      tagline: "Everything except merge — your vault’s full engine without the merge room bump.",
      match: "anchor",
    };
  }

  if (sameSet(b, ["map", "merge"])) {
    return {
      codename: "Confluence",
      tagline: "Mapping + merge room — lanes meet decisions.",
      match: "anchor",
    };
  }

  if (sameSet(b, ["fs", "commit", "map"])) {
    return {
      codename: "Trace",
      tagline: "Files, checkpoints, and folder→lane mapping — you can trace work end to end.",
      match: "anchor",
    };
  }

  if (sameSet(b, ["fs", "commit", "ptr"])) {
    return {
      codename: "Snapshot",
      tagline: "Files + commits + pointers — what’s current and per lane, frozen in this release.",
      match: "anchor",
    };
  }

  if (sameSet(b, ["fs", "commit"])) {
    return {
      codename: "Moment",
      tagline: "The smallest beat — save files and record commits.",
      match: "anchor",
    };
  }

  // Singles (designer-friendly)
  if (sameSet(b, ["map"])) {
    return { codename: "Atlas", tagline: "Lane map & import paths — where files land.", match: "anchor" };
  }
  if (sameSet(b, ["ptr"])) {
    return { codename: "Beacon", tagline: "Pointers — lane heads & current build.", match: "anchor" };
  }
  if (sameSet(b, ["fs"])) {
    return { codename: "Canvas", tagline: "Workspace layout & deterministic paths.", match: "anchor" };
  }
  if (sameSet(b, ["commit"])) {
    return { codename: "Spark", tagline: "Checkpoint engine — new commit contract.", match: "anchor" };
  }
  if (sameSet(b, ["merge"])) {
    return { codename: "Salon", tagline: "Merge room — integration & review.", match: "anchor" };
  }

  // Strong composites (common pairs / triples)
  if (sameSet(b, ["map", "ptr"])) {
    return {
      codename: "Meridian",
      tagline: "Map + pointers — lanes and “what’s live” aligned.",
      match: "anchor",
    };
  }
  if (sameSet(b, ["fs", "map"])) {
    return {
      codename: "Plot",
      tagline: "Files + mapping — layout meets lanes.",
      match: "anchor",
    };
  }
  if (sameSet(b, ["commit", "map"])) {
    return {
      codename: "Thread",
      tagline: "Commits + mapping — intent before seal.",
      match: "anchor",
    };
  }
  if (sameSet(b, ["ptr", "merge"])) {
    return {
      codename: "Harbor",
      tagline: "Pointers + merge — where the team docks decisions.",
      match: "anchor",
    };
  }

  if (sameSet(b, ["fs", "ptr"])) {
    return {
      codename: "Frame",
      tagline: "Files + pointers — path and what’s current.",
      match: "anchor",
    };
  }
  if (sameSet(b, ["commit", "ptr"])) {
    return {
      codename: "Signal",
      tagline: "Commits + pointers — checkpoints meet lane heads.",
      match: "anchor",
    };
  }
  if (sameSet(b, ["fs", "map", "ptr"])) {
    return {
      codename: "Lattice",
      tagline: "Files + map + pointers — grid of where things live and what’s live.",
      match: "anchor",
    };
  }
  if (sameSet(b, ["commit", "map", "ptr"])) {
    return {
      codename: "Weave",
      tagline: "Commits + map + pointers — intent, lanes, and current.",
      match: "anchor",
    };
  }
  if (sameSet(b, ["fs", "merge"])) {
    return {
      codename: "Pier",
      tagline: "Files + merge — artifacts meet review.",
      match: "anchor",
    };
  }
  if (sameSet(b, ["commit", "merge"])) {
    return {
      codename: "Treaty",
      tagline: "Commits + merge — sealed history meets convergence.",
      match: "anchor",
    };
  }
  if (sameSet(b, ["fs", "commit", "merge"])) {
    return {
      codename: "Covenant",
      tagline: "Files + commits + merge — restore path plus integration.",
      match: "anchor",
    };
  }
  if (sameSet(b, ["fs", "ptr", "merge"])) {
    return {
      codename: "Dock",
      tagline: "Files + pointers + merge — land the current build and close the loop.",
      match: "anchor",
    };
  }
  if (sameSet(b, ["commit", "ptr", "merge"])) {
    return {
      codename: "Summit",
      tagline: "Commits + pointers + merge — checkpoints, current, and decisions.",
      match: "anchor",
    };
  }
  if (sameSet(b, ["fs", "commit", "ptr", "merge"])) {
    return {
      codename: "Quarter",
      tagline: "Everything but mapping — file, commit, pointers, merge.",
      match: "anchor",
    };
  }

  // Map+merge with more pillars: still “Confluence family” if both present
  if (hasAll(b, ["map", "merge"]) && b.size >= 3) {
    return {
      codename: "Confluence+",
      tagline: `Mapping & merge plus ${b.size - 2} more pillar(s) — broad integration release.`,
      match: "anchor",
    };
  }

  // Near-full stack without echo name
  if (b.size >= 4 && hasAll(b, ["fs", "commit", "map", "ptr"])) {
    return {
      codename: "Echo+",
      tagline: "Nearly the full spine — see manifest for exact majors.",
      match: "anchor",
    };
  }

  const order: OOOPulsePillar[] = ["fs", "commit", "map", "ptr", "merge"];
  const labels: Record<OOOPulsePillar, string> = {
    fs: "File",
    commit: "Commit",
    map: "Map",
    ptr: "Pointers",
    merge: "Merge",
  };
  const parts = order.filter((k) => b.has(k)).map((k) => labels[k]);

  return {
    codename: "Polyphony",
    tagline: `${parts.join(" + ")} — multi-pillar update; check numbers on each line.`,
    match: "fallback",
  };
}
