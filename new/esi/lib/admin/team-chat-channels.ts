export const TEAM_CHAT_CHANNELS = [
  {
    id: "general",
    label: "general",
    description: "Day-to-day team coordination",
  },
  {
    id: "beta",
    label: "beta-ops",
    description: "Beta invites, lounge moderation, and host prep",
  },
  {
    id: "product",
    label: "product",
    description: "Ship plans, changelog, and roadmap",
  },
  {
    id: "ops",
    label: "ops",
    description: "Deploys, incidents, and infra",
  },
] as const;

export type TeamChatChannelId = (typeof TEAM_CHAT_CHANNELS)[number]["id"];

export type TeamChatFeedKey = TeamChatChannelId | `dm:${string}` | `custom:${string}`;

export function customTeamChannelKey(slug: string): `custom:${string}` {
  return `custom:${slug}`;
}

export function parseCustomTeamSlug(feedKey: string): string | null {
  if (!feedKey.startsWith("custom:")) return null;
  const slug = feedKey.slice(7);
  return /^[a-z0-9-]{2,48}$/.test(slug) ? slug : null;
}

export function slugifyTeamChannelLabel(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function isTeamChatChannelId(value: string): value is TeamChatChannelId {
  return TEAM_CHAT_CHANNELS.some((c) => c.id === value);
}

export function isTeamChatFeedKey(value: string): value is TeamChatFeedKey {
  if (isTeamChatChannelId(value)) return true;
  if (/^dm:[0-9a-f-]{36}$/i.test(value)) return true;
  if (parseCustomTeamSlug(value)) return true;
  return false;
}

export function dmFeedKey(threadId: string): `dm:${string}` {
  return `dm:${threadId}`;
}

export function parseDmThreadId(feedKey: string): string | null {
  if (!feedKey.startsWith("dm:")) return null;
  const id = feedKey.slice(3);
  return /^[0-9a-f-]{36}$/i.test(id) ? id : null;
}

export function teamChatChannel(id: TeamChatChannelId) {
  return TEAM_CHAT_CHANNELS.find((c) => c.id === id);
}

export function displayNameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "team";
  return local.replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function initialFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "?";
  return local.charAt(0).toUpperCase();
}
