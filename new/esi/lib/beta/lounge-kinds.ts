export const BETA_LOUNGE_KINDS = ["bug", "access", "howto", "general", "announcements"] as const;

export type BetaLoungeKind = (typeof BETA_LOUNGE_KINDS)[number];

export const BETA_LOUNGE_KIND_LABELS: Record<BetaLoungeKind, string> = {
  bug: "Something broke",
  access: "Can't access something",
  howto: "How do I…?",
  general: "General",
  announcements: "Announcements",
};

export const BETA_LOUNGE_KIND_HINTS: Record<BetaLoungeKind, string> = {
  bug: "What you expected vs what happened, steps to reproduce, and which screen.",
  access: "Invite code, sign-in email, or feature you cannot reach.",
  howto: "What you're trying to do in Esi — others may have solved it already.",
  general: "Chat with other beta engineers",
  announcements: "Updates from the Esi team",
};

export function isBetaLoungeKind(value: string): value is BetaLoungeKind {
  return (BETA_LOUNGE_KINDS as readonly string[]).includes(value);
}
