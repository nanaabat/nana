import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";

export const II1_LINE_WORLDS_LABEL = "Worlds";
export const II1_LINE_WORLDS_EMPTY =
  "Worlds is quiet. Drop a Line and Explore, Trending, and Pills start filling.";
export const II1_LINE_WORLDS_TAGLINE = "Search Lines · Explore · Trending · Pills";
export const II1_LINE_WORLDS_SEARCH_PLACEHOLDER = "Search Lines";
export const II1_LINE_WORLDS_PILLS_LABEL = "Pills";
export const II1_LINE_WORLDS_PILLS_LEDE = "Pills of text. Heat lifts the loud ones.";
export const II1_LINE_WORLDS_PILLS_EMPTY =
  "No pills yet. Drop a Line and the first ones collect here.";
export const II1_LINE_NEW_PILL = (n: number) =>
  n <= 1 ? "New Lines" : `${n} new Lines`;
export const II1_LINE_YOURS_EMPTY_POSTS = "No posts yet. Drop a Line.";
export const II1_LINE_YOURS_EMPTY_REPLIES = "No replies yet.";
export const II1_LINE_YOURS_EMPTY_REPOSTS = "No reposts yet.";
export const II1_LINE_YOURS_STATS_ACTIVE = (n: number) =>
  n === 1 ? "1 active" : `${n} active`;
export const II1_LINE_YOURS_STATS_SEALS = (n: number) =>
  n === 1 ? "1 seal" : `${n} seals`;
export const II1_LINE_YOURS_STATS_TOTAL = (n: number) =>
  n === 1 ? "1 Line" : `${n} Lines`;

/** Worlds discovery modes (Line search / explore surface). */
export type LineWorldModeId =
  | "explore"
  | "trending"
  | "pills"
  | "sports"
  | "entertainment";

export type LineWorldMode = {
  id: LineWorldModeId;
  label: string;
};

export const II1_LINE_WORLDS_MODES: LineWorldMode[] = [
  { id: "explore", label: "Explore" },
  { id: "trending", label: "Trending" },
  { id: "pills", label: "Pills" },
  { id: "sports", label: "Sports" },
  { id: "entertainment", label: "Entertainment" },
];

/** Loose keyword hints for topic pills until Lines carry real topics. */
export const II1_LINE_WORLD_TOPIC_KEYWORDS: Record<"sports" | "entertainment", string[]> = {
  sports: [
    "sport",
    "sports",
    "nba",
    "nfl",
    "mlb",
    "soccer",
    "football",
    "basketball",
    "tennis",
    "golf",
    "olympics",
    "match",
    "athlete",
    "championship",
    "league",
    "hockey",
    "cricket",
  ],
  entertainment: [
    "movie",
    "film",
    "music",
    "tv",
    "celebrity",
    "netflix",
    "concert",
    "album",
    "show",
    "actor",
    "actress",
    "entertainment",
    "comedy",
    "drama",
    "streaming",
    "podcast",
    "festival",
  ],
};

export function parseLineWorldMode(raw: string | null | undefined): LineWorldModeId {
  const v = (raw || "").trim().toLowerCase();
  if (v === "trending" || v === "pills" || v === "sports" || v === "entertainment") return v;
  return "explore";
}

export function lineMatchesWorldTopic(
  line: Ii1ShippedLine,
  topic: "sports" | "entertainment",
): boolean {
  const hay = `${line.body || ""} ${line.authorHandle || ""} ${line.authorDisplayName || ""}`.toLowerCase();
  return II1_LINE_WORLD_TOPIC_KEYWORDS[topic].some((kw) => hay.includes(kw));
}

export type YoursProfileTabId = "posts" | "replies" | "reposts";

export function parseYoursProfileTab(raw: string | null | undefined): YoursProfileTabId {
  const v = (raw || "").trim().toLowerCase();
  if (v === "replies" || v === "reposts") return v;
  return "posts";
}

export function filterYoursProfileLines(
  lines: Ii1ShippedLine[],
  tab: YoursProfileTabId,
): Ii1ShippedLine[] {
  if (tab === "replies") return lines.filter((l) => Boolean(l.replyToLineId));
  if (tab === "reposts") return lines.filter((l) => Boolean(l.quoteToLineId));
  return lines.filter((l) => !l.replyToLineId);
}

export type LineWorldBucketId = "now" | "today" | "week" | "earlier";

export type LineWorldBucket = {
  id: LineWorldBucketId;
  label: string;
  lines: Ii1ShippedLine[];
};

/** Engagement heat for Worlds trending (Pills ranking). */
export function lineWorldHeat(line: Ii1ShippedLine): number {
  const loves = Number(line.loves ?? 0);
  const omg = Number(line.omg ?? 0);
  const reposts = Number(line.reposts ?? 0);
  const seals = Number(line.replyCount ?? 0);
  const views = Number(line.views ?? 0);
  const ageHours = Math.max(
    0.25,
    (Date.now() - Date.parse(line.createdAt || "")) / 3_600_000,
  );
  const raw = loves * 3 + omg * 4 + reposts * 5 + seals * 2 + Math.min(views, 200) * 0.02;
  return raw / Math.pow(ageHours + 2, 1.15);
}

export function sortLinesByWorldHeat(lines: Ii1ShippedLine[]): Ii1ShippedLine[] {
  return [...lines].sort((a, b) => lineWorldHeat(b) - lineWorldHeat(a));
}

export function bucketLinesForTimeMachine(
  lines: Ii1ShippedLine[],
  now: Date = new Date(),
): LineWorldBucket[] {
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const weekAgo = new Date(now.getTime() - 7 * 24 * 3_600_000);
  const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);

  const buckets: Record<LineWorldBucketId, Ii1ShippedLine[]> = {
    now: [],
    today: [],
    week: [],
    earlier: [],
  };

  for (const line of lines) {
    const t = Date.parse(line.createdAt || "");
    if (Number.isNaN(t)) {
      buckets.earlier.push(line);
      continue;
    }
    if (t >= hourAgo.getTime()) buckets.now.push(line);
    else if (t >= startOfDay.getTime()) buckets.today.push(line);
    else if (t >= weekAgo.getTime()) buckets.week.push(line);
    else buckets.earlier.push(line);
  }

  const labels: Record<LineWorldBucketId, string> = {
    now: "Now",
    today: "Today",
    week: "This week",
    earlier: "Earlier",
  };

  return (["now", "today", "week", "earlier"] as const)
    .map((id) => ({ id, label: labels[id], lines: buckets[id] }))
    .filter((b) => b.lines.length > 0);
}

/** How many feed rows are newer than the viewer's known tip. */
export function countNewerLines(
  incoming: Ii1ShippedLine[],
  knownNewestId: string | null,
  knownNewestAt: string | null,
): Ii1ShippedLine[] {
  if (!knownNewestId && !knownNewestAt) return [];
  const knownAt = knownNewestAt ? Date.parse(knownNewestAt) : NaN;
  const newer: Ii1ShippedLine[] = [];
  for (const line of incoming) {
    if (knownNewestId && line.id === knownNewestId) break;
    if (!Number.isNaN(knownAt)) {
      const t = Date.parse(line.createdAt || "");
      if (!Number.isNaN(t) && t <= knownAt) continue;
    }
    if (knownNewestId && line.id === knownNewestId) continue;
    newer.push(line);
  }
  return newer;
}

export type LadderTipScope = "all" | "following";

export const II1_LADDER_TIP_SCOPE_KEY = "esi-ii1-ladder-tip-scope";

export function parseLadderTipScope(raw: string | null | undefined): LadderTipScope {
  return raw === "following" ? "following" : "all";
}

/** Soft-merge new Lines when the reader is already near the top (X-style). */
export const II1_LADDER_SOFT_MERGE_TOP_PX = 120;

export function isNearLadderTop(scrollY: number, thresholdPx = II1_LADDER_SOFT_MERGE_TOP_PX): boolean {
  return Number.isFinite(scrollY) && scrollY <= thresholdPx;
}

export function shouldSoftMergeLadderTip(opts: {
  nearTop: boolean;
  pendingCount: number;
}): boolean {
  return opts.nearTop && opts.pendingCount > 0;
}

export const II1_LINE_WORLDS_SCRUBBER: { id: LineWorldBucketId; label: string }[] = [
  { id: "now", label: "Now" },
  { id: "today", label: "Today" },
  { id: "week", label: "Week" },
  { id: "earlier", label: "Earlier" },
];

export function worldsBucketAnchorId(bucketId: LineWorldBucketId): string {
  return `ii1-worlds-bucket-${bucketId}`;
}

/** Stable machine-mode snapshot so reload heat does not reshuffle history under you. */
export function freezeWorldsMachineBuckets(
  lines: Ii1ShippedLine[],
  now: Date = new Date(),
): LineWorldBucket[] {
  return bucketLinesForTimeMachine(lines, now);
}

/** Flat Pills: hottest Lines as text chips (no Time Machine eras or ladder). */
export function listWorldsPills(lines: Ii1ShippedLine[], limit = 48): Ii1ShippedLine[] {
  const cap = Math.min(100, Math.max(1, limit));
  return sortLinesByWorldHeat(lines).slice(0, cap);
}

/** Relative heat weight for pill typography (1 quiet … 4 loud). */
export type WorldsPillWeight = 1 | 2 | 3 | 4;

export function worldsPillWeight(line: Ii1ShippedLine, maxHeat: number): WorldsPillWeight {
  const heat = lineWorldHeat(line);
  const ceiling = Math.max(maxHeat, 1e-6);
  const ratio = heat / ceiling;
  if (ratio >= 0.72) return 4;
  if (ratio >= 0.42) return 3;
  if (ratio >= 0.18) return 2;
  return 1;
}

export function worldsPillMaxHeat(lines: Ii1ShippedLine[]): number {
  let max = 0;
  for (const line of lines) {
    const h = lineWorldHeat(line);
    if (h > max) max = h;
  }
  return max;
}

/** Longer snippet for louder pills; keeps the cloud readable. */
export function worldsPillSnippet(body: string, weight: WorldsPillWeight): string {
  const text = (body || "").trim() || "Line";
  const cap = weight >= 4 ? 72 : weight >= 3 ? 56 : weight >= 2 ? 42 : 28;
  if (text.length <= cap) return text;
  return `${text.slice(0, cap).trimEnd()}…`;
}
