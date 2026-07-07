import type { BetaLoungeKind } from "@/lib/beta/lounge-kinds";

export type BetaLoungeChannel = {
  id: BetaLoungeKind | "announcements";
  label: string;
  slug: string;
  description: string;
  icon: string;
  staffOnly?: boolean;
};

export const BETA_LOUNGE_CHANNELS: BetaLoungeChannel[] = [
  {
    id: "general",
    label: "general",
    slug: "general",
    description: "Chat with other beta engineers",
    icon: "#",
  },
  {
    id: "bug",
    label: "bugs",
    slug: "bugs",
    description: "Something broke — steps to reproduce help",
    icon: "#",
  },
  {
    id: "access",
    label: "access-help",
    slug: "access-help",
    description: "Invite codes, sign-in, and permissions",
    icon: "#",
  },
  {
    id: "howto",
    label: "how-to",
    slug: "how-to",
    description: "Tips, workflows, and questions",
    icon: "#",
  },
  {
    id: "announcements",
    label: "announcements",
    slug: "announcements",
    description: "Updates from the Esi team",
    icon: "#",
    staffOnly: true,
  },
];

export function channelForKind(kind: string): BetaLoungeChannel | undefined {
  if (kind === "announcements") {
    return BETA_LOUNGE_CHANNELS.find((c) => c.id === "announcements");
  }
  return BETA_LOUNGE_CHANNELS.find((c) => c.id === kind);
}

export function isChannelId(value: string): value is BetaLoungeKind | "announcements" {
  return BETA_LOUNGE_CHANNELS.some((c) => c.id === value);
}
