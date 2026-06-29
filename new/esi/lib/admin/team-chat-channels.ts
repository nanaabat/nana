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

export function isTeamChatChannelId(value: string): value is TeamChatChannelId {
  return TEAM_CHAT_CHANNELS.some((c) => c.id === value);
}

export function teamChatChannel(id: TeamChatChannelId) {
  return TEAM_CHAT_CHANNELS.find((c) => c.id === id);
}
