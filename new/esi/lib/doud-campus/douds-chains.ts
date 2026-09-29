/**
 * Douds Lounge rooms inside Chains.
 *
 * #douds is open to every paid Doud Campus student. Photos are welcome there.
 * Each campus group has its own room. Only members of that group can open it.
 * Staff and admin can open the campus room and every group room.
 *
 * Team Chain is a different folder. Campus membership never opens it.
 */

export const DOUDS_CHAIN_PREFIX = "douds:";
export const DOUDS_CAMPUS_THREAD_ID = "douds:campus";
export const DOUDS_CAMPUS_CHANNEL = "campus";
export const DOUDS_GROUP_THREAD_PREFIX = "douds:group:";

export const DOUDS_CAMPUS_SLUG = "douds";
export const DOUDS_CAMPUS_DESCRIPTION =
  "Open to every doud on Doud Campus. Photos are welcome.";

export type DoudsChainRef =
  | { scope: "campus"; channel: typeof DOUDS_CAMPUS_CHANNEL }
  | { scope: "group"; channel: string; groupId: string };

const GROUP_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function doudsGroupThreadId(groupId: string): string {
  return `${DOUDS_GROUP_THREAD_PREFIX}${String(groupId || "").trim()}`;
}

export function parseDoudsChainThreadId(id: string | null | undefined): DoudsChainRef | null {
  const raw = String(id || "").trim();
  if (raw === DOUDS_CAMPUS_THREAD_ID) {
    return { scope: "campus", channel: DOUDS_CAMPUS_CHANNEL };
  }
  if (!raw.startsWith(DOUDS_GROUP_THREAD_PREFIX)) return null;
  const groupId = raw.slice(DOUDS_GROUP_THREAD_PREFIX.length).trim();
  if (!GROUP_ID_RE.test(groupId)) return null;
  return { scope: "group", channel: groupId, groupId };
}

/** Campus room and group rooms both keep photo Lines. Team Chain does not use this. */
export function doudsChainAllowsImages(id: string | null | undefined): boolean {
  const room = parseDoudsChainThreadId(id);
  return room?.scope === "campus" || room?.scope === "group";
}

/** Paid Doud Campus students, plus staff and admin. */
export function canSeeDoudsLounge(input: {
  staffOrAdmin: boolean;
  doudCampus: boolean;
}): boolean {
  return input.staffOrAdmin || input.doudCampus;
}

/** Group room: members of that group, and staff or admin for every group. */
export function canSeeDoudsGroupChain(input: {
  staffOrAdmin: boolean;
  member: boolean;
}): boolean {
  return input.staffOrAdmin || input.member;
}

/**
 * Team Chain is internal.
 * A Doud Campus seat does not open it. Only the admin console capability does.
 */
export function canSeeTeamChain(input: { adminConsole: boolean; doudCampus?: boolean }): boolean {
  return input.adminConsole;
}

export function slugifyDoudsGroupName(name: string): string {
  const slug = String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug.length >= 2 ? slug : "group";
}
