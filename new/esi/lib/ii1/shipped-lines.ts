/** Shipped II.I Lines: short text posts for Line tab public feed + profile Lines (not Explore main feed). */

import {
  II1_LINE_ATTACH_MAX_ITEMS,
  joinLineBodyMedia,
  splitLineBodyMedia,
} from "@/lib/ii1/line-attach-media";

/** II.I-native Line vocabulary (avoid tweet/thread/retweet wording in product UI). */
export const II1_LINE_VERB = "Drop";
export const II1_LINE_VERB_ING = "Dropping";
export const II1_LINE_COMPOSE_LABEL = "Drop a Line";
export const II1_LINE_COMPOSE_PLACEHOLDER = "Drop a Line…";
export const II1_LINE_REPLY_VERB = "Seal";
export const II1_LINE_REPLY_PLACEHOLDER = "Seal this chain…";
export const II1_LINE_CHAIN_LABEL = "Chain";
export const II1_LINE_SEAL_COUNT = (n: number) => (n === 1 ? "1 seal" : `${n} seals`);
/**
 * Author-only continuation of own Dropped text (immutable tip; Time Machine spine).
 * Distinct from Seal (anyone joining the chain). See `lib/ii1/line-addon.ts`.
 */
export const II1_LINE_ADDON_VERB = "Add on";
export const II1_LINE_ADDON_PLACEHOLDER = "Add on to this Line…";
export const II1_LINE_ADDON_CONTEXT =
  "Add on keeps prior text. Open the chain to Time Machine earlier tips.";
export const II1_LINE_ADDON_COUNT = (n: number) => (n === 1 ? "1 add-on" : `${n} add-ons`);
export const II1_LINE_QUOTE_VERB = "Quote";
export const II1_LINE_QUOTE_PLACEHOLDER = "Quote with your take…";
export const II1_LINE_FORK_VERB = "Fork";
export const II1_LINE_FORK_PLACEHOLDER = "Fork to your vault or Chronicle…";
export const II1_LINE_FORK_CONTEXT = "Fork branches to your ladder with work attached";
export const II1_LINE_SEAL_CONTEXT = "Seal adds to this chain";

/** Public Line feed positioning (not generic social). */
export const II1_LINE_FEED_TITLE = "Line";
export const II1_LINE_LANE_LABEL = "Lane";
/** Public Line feed (was "Home"). */
export const II1_LINE_LADDER_LABEL = "Ladder";
/** @deprecated use II1_LINE_LADDER_LABEL */
export const II1_LINE_HOME_LABEL = II1_LINE_LADDER_LABEL;
export const II1_LINE_YOURS_LABEL = "Yours";
export const II1_LINE_WORLDS_LABEL = "Worlds";
export const II1_LINE_CHAINS_LABEL = "Chains";
export const II1_LINE_CHAINS_SEARCH_PLACEHOLDER = "Search chains";
export const II1_LINE_CHAINS_EMPTY =
  "No chains in this folder yet. Primary is people you talk with. Vault, Lounge, and Team stay in their own folders.";
export const II1_LINE_CHAINS_EMPTY_PANE =
  "Open a chain to keep the next moments linked.";
export const II1_LINE_CHAINS_COMPOSE_PLACEHOLDER = "Continue the chain…";
export const II1_LINE_CHAINS_COMPOSE_LABEL = "Continue the chain";
/** @deprecated Chains never advertise encryption in UI; use II1_LINE_CHAIN_LABEL. */
export const II1_LINE_CHAINS_ENCRYPTED = II1_LINE_CHAIN_LABEL;
export const II1_LINE_CHAINS_NEW_LABEL = "New chain";
export const II1_LINE_CHAINS_NEW_GROUP_LABEL = "New group chain";
export const II1_LINE_CHAINS_FOLDER_PRIMARY = "Primary";
export const II1_LINE_CHAINS_FOLDER_GENERAL = "General";
export const II1_LINE_CHAINS_FOLDER_VAULT = "Vault";
export const II1_LINE_CHAINS_FOLDER_LOUNGE = "Lounge";
export const II1_LINE_CHAINS_FOLDER_DOUDS = "Douds";
export const II1_LINE_CHAINS_FOLDER_REQUESTS = "Hidden";
export const II1_LINE_CHAINS_FOLDER_TEAM = "Team";
export const II1_LINE_CHAINS_FOLDER_HINT_PRIMARY =
  "People you talk with. Newest Line stays on top.";
export const II1_LINE_CHAINS_FOLDER_HINT_GENERAL =
  "Groups you joined. Pin one to keep it with Primary.";
export const II1_LINE_CHAINS_FOLDER_HINT_VAULT =
  "Project chains stay here so vault talk never mixes with friends.";
export const II1_LINE_CHAINS_FOLDER_HINT_LOUNGE =
  "Beta rooms. One topic each. Open a room and keep talking.";
export const II1_LINE_CHAINS_FOLDER_HINT_DOUDS =
  "Douds Lounge. #douds is open to every doud, and photos are welcome there. Group rooms stay with that group. Staff and admin can open every room.";
export const II1_LINE_CHAINS_FOLDER_HINT_REQUESTS =
  "Chain requests you have not accepted yet.";
export const II1_LINE_CHAINS_FOLDER_HINT_TEAM =
  "Staff rooms. Only staff and admin. This folder is not part of Douds Lounge.";
export const II1_LINE_CHAINS_LOUNGE_BOOK = "Book help";
export const II1_LINE_CHAINS_LOUNGE_KIT = "Beta kit";
export const II1_LINE_CHAINS_ROOM_LOUNGE = "Beta room";
export const II1_LINE_CHAINS_ROOM_DOUDS = "Douds room";
export const II1_LINE_CHAINS_ROOM_TEAM = "Staff room";

export function chainFolderHint(folder: string): string {
  switch (folder) {
    case "general":
      return II1_LINE_CHAINS_FOLDER_HINT_GENERAL;
    case "vault":
      return II1_LINE_CHAINS_FOLDER_HINT_VAULT;
    case "lounge":
      return II1_LINE_CHAINS_FOLDER_HINT_LOUNGE;
    case "douds":
      return II1_LINE_CHAINS_FOLDER_HINT_DOUDS;
    case "requests":
      return II1_LINE_CHAINS_FOLDER_HINT_REQUESTS;
    case "team":
      return II1_LINE_CHAINS_FOLDER_HINT_TEAM;
    default:
      return II1_LINE_CHAINS_FOLDER_HINT_PRIMARY;
  }
}

export function chainFolderEmptyCopy(folder: string): string {
  switch (folder) {
    case "lounge":
      return "No beta rooms yet. Lounge unlocks with beta membership.";
    case "douds":
      return "No Douds rooms yet. Douds Lounge opens with Doud Campus.";
    case "team":
      return "No staff rooms. Team Line is for staff and admin only.";
    case "vault":
      return "No vault chains yet. Open a project to start one.";
    case "requests":
      return "No hidden requests.";
    case "general":
      return "No group chains in General yet.";
    default:
      return II1_LINE_CHAINS_EMPTY;
  }
}

/** @deprecated subtitles removed from Line surface header */
export const II1_LINE_FEED_TAGLINE = "Line Lane · process in motion";
export const II1_LINE_FEED_EMPTY =
  "No Lines yet. Builders drop short notes tied to vaults, Chronicle, and process.";
export const II1_LINE_YOURS_EMPTY = "Drop your first Line about what you are building.";

/** Caption / compose field limit (UI + assertLineBody text check). */
export const II1_LINE_MAX_CHARS = 280;
/**
 * Full stored body: caption + trailing media proxy URLs (see joinLineBodyMedia).
 * Must stay in sync with esi_ii1_lines_body_len (≤4000).
 */
export const II1_LINE_BODY_STORAGE_MAX = 4000;
export const II1_LINE_MIN_CHARS = 1;
export const II1_LINE_24H_MS = 24 * 60 * 60 * 1000;

export const II1_LINE_EXPIRY_MODES = ["24h", "until_archived"] as const;
export type Ii1LineExpiryMode = (typeof II1_LINE_EXPIRY_MODES)[number];

/** User-chosen visibilities in the Drop composer / public API. */
export const II1_LINE_USER_VISIBILITIES = ["public", "followers"] as const;
export type Ii1LineUserVisibility = (typeof II1_LINE_USER_VISIBILITIES)[number];

/** Includes server-only `vault` (owner + collaborators; not public unless the vault is). */
export const II1_LINE_VISIBILITIES = ["public", "followers", "vault"] as const;
export type Ii1LineVisibility = (typeof II1_LINE_VISIBILITIES)[number];

export type Ii1LineRowLike = {
  expiryMode: Ii1LineExpiryMode;
  expiresAt: string | null;
  archivedAt: string | null;
};

export function isIi1LineExpiryMode(value: unknown): value is Ii1LineExpiryMode {
  return typeof value === "string" && (II1_LINE_EXPIRY_MODES as readonly string[]).includes(value);
}

export function isIi1LineVisibility(value: unknown): value is Ii1LineVisibility {
  return typeof value === "string" && (II1_LINE_VISIBILITIES as readonly string[]).includes(value);
}

export function isIi1LineUserVisibility(value: unknown): value is Ii1LineUserVisibility {
  return typeof value === "string" && (II1_LINE_USER_VISIBILITIES as readonly string[]).includes(value);
}

/** When shipping with `24h`, set expires_at to createdAt + 24 hours. `until_archived` has no clock expiry. */
export function computeLineExpiresAt(
  mode: Ii1LineExpiryMode,
  createdAt: Date = new Date(),
): string | null {
  if (mode === "24h") {
    return new Date(createdAt.getTime() + II1_LINE_24H_MS).toISOString();
  }
  return null;
}

/**
 * Active = not archived, and if 24h mode, expires_at is still in the future.
 * Owner may still see archived rows via includeArchived list filters.
 */
export function isLineActive(line: Ii1LineRowLike, now: Date = new Date()): boolean {
  if (line.archivedAt) return false;
  if (line.expiryMode === "24h") {
    if (!line.expiresAt) return false;
    const expires = new Date(line.expiresAt);
    if (Number.isNaN(expires.getTime())) return false;
    if (expires.getTime() <= now.getTime()) return false;
  }
  return true;
}

export function sanitizeLineBody(raw: string): string {
  return raw.replace(/\0/g, "").replace(/\r\n/g, "\n").trim();
}

export function assertLineBody(raw: string): string {
  const body = sanitizeLineBody(raw);
  const { text, media } = splitLineBodyMedia(body);
  if (!text && media.length === 0) {
    throw new Error("Line cannot be empty");
  }
  if (text.length > II1_LINE_MAX_CHARS) {
    throw new Error(`Line is too long (max ${II1_LINE_MAX_CHARS} characters)`);
  }
  if (media.length > II1_LINE_ATTACH_MAX_ITEMS) {
    throw new Error(`Up to ${II1_LINE_ATTACH_MAX_ITEMS} media per Line`);
  }
  const merged = joinLineBodyMedia(text, media);
  if (merged.length < II1_LINE_MIN_CHARS) {
    throw new Error("Line cannot be empty");
  }
  if (merged.length > II1_LINE_BODY_STORAGE_MAX) {
    throw new Error("Line media is too large to ship. Remove a photo and try again.");
  }
  return merged;
}

/** Remaining ms until a 24h Line expires; null when not clock-expiring or already inactive. */
export function lineRemainingMs(line: Ii1LineRowLike, now: Date = new Date()): number | null {
  if (!isLineActive(line, now)) return null;
  if (line.expiryMode !== "24h" || !line.expiresAt) return null;
  const expires = new Date(line.expiresAt).getTime();
  if (Number.isNaN(expires)) return null;
  return Math.max(0, expires - now.getTime());
}

/** Short status label for active/expired/archived shipped Lines in UI. */
export function formatShippedLineMeta(
  line: Ii1LineRowLike & { active?: boolean },
  now: Date = new Date(),
): string {
  if (line.archivedAt) return "Archived";
  const active = typeof line.active === "boolean" ? line.active : isLineActive(line, now);
  if (!active && line.expiryMode === "24h") return "Expired";
  if (line.expiryMode === "24h" && line.expiresAt) {
    const ms = new Date(line.expiresAt).getTime() - now.getTime();
    if (ms <= 0) return "Expired";
    const hrs = Math.ceil(ms / 3_600_000);
    return hrs <= 1 ? "Expires in ~1h" : `Expires in ~${hrs}h`;
  }
  return "Until archived";
}

/** Short live countdown for 24h Lines. */
export function formatLineLiveRemaining(
  line: Ii1LineRowLike,
  now: Date = new Date(),
): string | null {
  const ms = lineRemainingMs(line, now);
  if (ms == null || ms <= 0) return null;
  const hrs = Math.ceil(ms / 3_600_000);
  if (hrs <= 1) return "~1h left";
  return `~${hrs}h left`;
}

export type Ii1LineSurfaceId = "lines" | "yours" | "worlds" | "inbox";

export function parseIi1LineSurface(raw: unknown): Ii1LineSurfaceId {
  if (raw === "inbox" || raw === "chats" || raw === "messages") return "inbox";
  if (raw === "yours" || raw === "mine" || raw === "me") return "yours";
  if (raw === "worlds" || raw === "world" || raw === "trending") return "worlds";
  return "lines";
}

/** Compact relative time for Line feed cards. */
export function formatLineFeedTime(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const diffMs = now.getTime() - d.getTime();
  if (diffMs < 60_000) return "now";
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
