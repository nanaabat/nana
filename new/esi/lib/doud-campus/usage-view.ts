/**
 * Public Doud Campus usage view.
 * Labels are anonymous (Doud 1). Identity fields are never copied through.
 */

import { APP_SURFACE_LABELS, surfaceForPath, type AppSurface } from "@/lib/analytics/app-surfaces";
import { normalizeCommandName } from "@/lib/analytics/allowed-events";

export const CAMPUS_USAGE_WINDOW_DAYS = 30;

const IDENTITY_KEYS = new Set([
  "email",
  "name",
  "phone",
  "school",
  "schoolid",
  "school_id",
  "major",
  "instagram",
  "handle",
  "tiktok",
  "x_handle",
  "xhandle",
  "user_id",
  "userid",
  "owner_id",
  "display_name",
  "firstname",
  "first_name",
  "lastname",
  "last_name",
]);

export type CountRow = { label: string; count: number };

export type DoudCampusDoudUsage = {
  label: string;
  lastActive: string | null;
  chronicle: {
    moments: number;
    seals: number;
    lands: number;
    historyOpens: number;
    forks: number;
    merges: number;
    compares: number;
  };
  vaults: { owned: number; opens: number };
  ii1: {
    posts: number;
    likes: number;
    saves: number;
    impressions: number;
    more: number;
    less: number;
    lines: number;
    lineLoves: number;
  };
  doud: { wakes: number; actions: number; lessons: number };
  hosts: CountRow[];
  esiTopSurfaces: CountRow[];
  mist: number;
  trace: number;
  desk: number;
  topCommands: CountRow[];
};

export type GeometryPublicRow = {
  label: string;
  kind: string;
  host: string | null;
  command: string | null;
  hash: string | null;
  bytes: number | null;
  vaultRef: string | null;
  at: string;
};

export type DoudCampusUsageSummary = {
  linked: number;
  unlinked: number;
  windowDays: number;
  liked: {
    commands: CountRow[];
    surfaces: CountRow[];
    hosts: CountRow[];
    events: CountRow[];
    ii1More: number;
    ii1Less: number;
  };
  douds: DoudCampusDoudUsage[];
  meet: { bookings: number; byHour: CountRow[] };
  geometry: {
    indexed: number;
    casObjects: number;
    casBytes: number;
    gosMoments: number;
    recent: GeometryPublicRow[];
  };
};

export type UsageEvent = {
  userId: string;
  event: string;
  connector: string | null;
  createdAt: string;
  command: string | null;
  path: string | null;
  hostModel: string | null;
};

export type UsagePage = {
  userId: string;
  surface: string;
  path: string;
  createdAt: string;
};

export type UsageMoment = {
  userId: string;
  command: string | null;
  vaultId: string;
  recordedAt: string;
};

export function identityKeysIn(value: unknown, found: Set<string> = new Set()): string[] {
  if (!value || typeof value !== "object") return [...found];
  if (Array.isArray(value)) {
    for (const item of value) identityKeysIn(item, found);
    return [...found];
  }
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (IDENTITY_KEYS.has(key.toLowerCase())) found.add(key);
    identityKeysIn(child, found);
  }
  return [...found];
}

function bump(bag: Map<string, number>, key: string | null | undefined, by = 1): void {
  const label = key?.trim();
  if (!label) return;
  bag.set(label, (bag.get(label) ?? 0) + by);
}

function topFrom(bag: Map<string, number>, limit = 8): CountRow[] {
  return [...bag.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([label, count]) => ({ label, count }));
}

function surfaceLabel(surface: string): string {
  if (surface in APP_SURFACE_LABELS) return APP_SURFACE_LABELS[surface as AppSurface];
  return surface;
}

function emptyDoud(label: string): DoudCampusDoudUsage {
  return {
    label,
    lastActive: null,
    chronicle: { moments: 0, seals: 0, lands: 0, historyOpens: 0, forks: 0, merges: 0, compares: 0 },
    vaults: { owned: 0, opens: 0 },
    ii1: { posts: 0, likes: 0, saves: 0, impressions: 0, more: 0, less: 0, lines: 0, lineLoves: 0 },
    doud: { wakes: 0, actions: 0, lessons: 0 },
    hosts: [],
    esiTopSurfaces: [],
    mist: 0,
    trace: 0,
    desk: 0,
    topCommands: [],
  };
}

function touch(row: DoudCampusDoudUsage, at: string | null): void {
  if (!at) return;
  if (!row.lastActive || at > row.lastActive) row.lastActive = at;
}

export function anonymousDoudLabel(index: number): string {
  return `Doud ${index}`;
}

export type CampusUsageParts = {
  linked: { userId: string; createdAt: string }[];
  unlinked: number;
  events: UsageEvent[];
  pages: UsagePage[];
  moments: UsageMoment[];
  seals: { userId: string; at: string }[];
  projects: { userId: string }[];
  gosMoments: { userId: string }[];
  ii1Posts: { userId: string }[];
  ii1Likes: { userId: string }[];
  ii1Saves: { userId: string }[];
  ii1Impressions: { userId: string }[];
  ii1Signals: { userId: string; signal: string }[];
  ii1Lines: { userId: string }[];
  ii1LineLoves: { userId: string }[];
  meetHours: string[];
  geometry: {
    userId: string;
    kind: string;
    host: string | null;
    command: string | null;
    hash: string | null;
    bytes: number | null;
    vaultRef: string | null;
    at: string;
  }[];
  cas: { userId: string; hash: string | null; bytes: number; at: string }[];
};

export function buildDoudCampusUsageView(parts: CampusUsageParts): DoudCampusUsageSummary {
  const ordered = [...parts.linked].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.userId.localeCompare(b.userId));
  const labelByUser = new Map<string, string>();
  const rows = new Map<string, DoudCampusDoudUsage>();
  ordered.forEach((person, index) => {
    const label = anonymousDoudLabel(index + 1);
    labelByUser.set(person.userId, label);
    rows.set(person.userId, emptyDoud(label));
  });

  const ensure = (userId: string): DoudCampusDoudUsage | null => rows.get(userId) ?? null;

  const cohortCommands = new Map<string, number>();
  const cohortSurfaces = new Map<string, number>();
  const cohortHosts = new Map<string, number>();
  const cohortEvents = new Map<string, number>();
  const commandByUser = new Map<string, Map<string, number>>();
  const surfaceByUser = new Map<string, Map<string, number>>();
  const hostByUser = new Map<string, Map<string, number>>();

  const userBag = (store: Map<string, Map<string, number>>, userId: string) => {
    let bag = store.get(userId);
    if (!bag) {
      bag = new Map();
      store.set(userId, bag);
    }
    return bag;
  };

  for (const event of parts.events) {
    const row = ensure(event.userId);
    if (!row) continue;
    touch(row, event.createdAt);
    bump(cohortEvents, event.event);
    const host = event.connector?.trim() || null;
    if (host) {
      bump(cohortHosts, host);
      bump(userBag(hostByUser, event.userId), host);
    }
    if (event.hostModel === "mist" || event.event.startsWith("mist.")) row.mist += 1;
    if (event.hostModel === "trace" || event.event.startsWith("trace.")) row.trace += 1;
    if (host === "desk") row.desk += 1;
    if (event.event === "land.completed" || event.event === "land.wrong_reported") row.chronicle.lands += 1;
    if (event.event === "history.panel.opened") row.chronicle.historyOpens += 1;
    if (event.event === "branch.forked") row.chronicle.forks += 1;
    if (event.event === "branch.merged") row.chronicle.merges += 1;
    if (event.event === "echo.compare.on" || event.event === "echo.compare.off") row.chronicle.compares += 1;
    if (event.event === "doud.wake") row.doud.wakes += 1;
    if (event.event === "doud.action") row.doud.actions += 1;
    if (event.event === "doud.lesson") row.doud.lessons += 1;
    if (event.event === "esi.page" && event.path) {
      const surface = surfaceLabel(surfaceForPath(event.path).surface);
      bump(cohortSurfaces, surface);
      bump(userBag(surfaceByUser, event.userId), surface);
      if (event.path.startsWith("/projects")) row.vaults.opens += 1;
      if (event.path.includes("/download/desktop")) row.desk += 1;
    }
    const command = normalizeCommandName(event.command);
    if (command) {
      bump(cohortCommands, command);
      bump(userBag(commandByUser, event.userId), command);
    }
  }

  for (const page of parts.pages) {
    const row = ensure(page.userId);
    if (!row) continue;
    touch(row, page.createdAt);
    const surface = surfaceLabel(page.surface || surfaceForPath(page.path).surface);
    bump(cohortSurfaces, surface);
    bump(userBag(surfaceByUser, page.userId), surface);
    if (page.surface === "vault" || page.surface === "vaults" || page.path.startsWith("/projects")) {
      row.vaults.opens += 1;
    }
    if (page.path.includes("/download/desktop") || page.path.startsWith("/desk")) row.desk += 1;
  }

  for (const moment of parts.moments) {
    const row = ensure(moment.userId);
    if (!row) continue;
    row.chronicle.moments += 1;
    touch(row, moment.recordedAt);
    const command = normalizeCommandName(moment.command);
    if (command) {
      bump(cohortCommands, command);
      bump(userBag(commandByUser, moment.userId), command);
    }
  }

  for (const seal of parts.seals) {
    const row = ensure(seal.userId);
    if (!row) continue;
    row.chronicle.seals += 1;
    touch(row, seal.at);
  }

  for (const project of parts.projects) {
    const row = ensure(project.userId);
    if (row) row.vaults.owned += 1;
  }

  let gosMoments = 0;
  for (const moment of parts.gosMoments) {
    if (!ensure(moment.userId)) continue;
    gosMoments += 1;
  }

  const addIi1 = (
    list: { userId: string }[],
    pick: (row: DoudCampusDoudUsage) => void,
  ) => {
    for (const item of list) {
      const row = ensure(item.userId);
      if (row) pick(row);
    }
  };
  addIi1(parts.ii1Posts, (row) => {
    row.ii1.posts += 1;
  });
  addIi1(parts.ii1Likes, (row) => {
    row.ii1.likes += 1;
  });
  addIi1(parts.ii1Saves, (row) => {
    row.ii1.saves += 1;
  });
  addIi1(parts.ii1Impressions, (row) => {
    row.ii1.impressions += 1;
  });
  addIi1(parts.ii1Lines, (row) => {
    row.ii1.lines += 1;
  });
  addIi1(parts.ii1LineLoves, (row) => {
    row.ii1.lineLoves += 1;
  });

  let ii1More = 0;
  let ii1Less = 0;
  for (const signal of parts.ii1Signals) {
    const row = ensure(signal.userId);
    if (!row) continue;
    if (signal.signal === "more") {
      row.ii1.more += 1;
      ii1More += 1;
    } else if (signal.signal === "less") {
      row.ii1.less += 1;
      ii1Less += 1;
    }
  }

  for (const [userId, row] of rows) {
    row.topCommands = topFrom(commandByUser.get(userId) ?? new Map());
    row.esiTopSurfaces = topFrom(surfaceByUser.get(userId) ?? new Map(), 5);
    row.hosts = topFrom(hostByUser.get(userId) ?? new Map(), 5);
  }

  const hourBag = new Map<string, number>();
  for (const iso of parts.meetHours) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) continue;
    const hour = date.getUTCHours().toString().padStart(2, "0");
    bump(hourBag, `${hour}:00 UTC`);
  }

  let casBytes = 0;
  const recentGeometry: GeometryPublicRow[] = [];
  for (const row of parts.geometry) {
    const label = labelByUser.get(row.userId);
    if (!label) continue;
    recentGeometry.push({
      label,
      kind: row.kind,
      host: row.host,
      command: row.command,
      hash: row.hash ? row.hash.slice(0, 12) : null,
      bytes: row.bytes,
      vaultRef: row.vaultRef,
      at: row.at,
    });
  }
  for (const row of parts.cas) {
    if (!labelByUser.has(row.userId)) continue;
    casBytes += row.bytes;
  }

  const douds = [...rows.values()].sort((a, b) => {
    const left = a.lastActive ?? "";
    const right = b.lastActive ?? "";
    return right.localeCompare(left) || a.label.localeCompare(b.label, undefined, { numeric: true });
  });

  return {
    linked: ordered.length,
    unlinked: parts.unlinked,
    windowDays: CAMPUS_USAGE_WINDOW_DAYS,
    liked: {
      commands: topFrom(cohortCommands),
      surfaces: topFrom(cohortSurfaces),
      hosts: topFrom(cohortHosts),
      events: topFrom(cohortEvents),
      ii1More,
      ii1Less,
    },
    douds,
    meet: { bookings: parts.meetHours.length, byHour: topFrom(hourBag, 12) },
    geometry: {
      indexed: recentGeometry.length,
      casObjects: parts.cas.filter((row) => labelByUser.has(row.userId)).length,
      casBytes,
      gosMoments,
      recent: recentGeometry.slice(0, 40),
    },
  };
}
