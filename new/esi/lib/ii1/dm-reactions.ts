/** Allowed emoji reactions on II.I Line (DM) messages. Keep in sync with API validation. */

/** Love / OMG / Fork first (Line rail parity), then light extras. */
export const II1_DM_REACTION_EMOJIS = ["❤️", "😮", "🔀", "👍", "😂", "🔥"] as const;

export type Ii1DmReactionEmoji = (typeof II1_DM_REACTION_EMOJIS)[number];

/** Short labels for Chains picker (Love / OMG / Fork). */
export const II1_DM_REACTION_LABELS: Partial<Record<Ii1DmReactionEmoji, string>> = {
  "❤️": "Love",
  "😮": "OMG",
  "🔀": "Fork",
};

export function listAllowedDmReactionEmojis(): string[] {
  return [...II1_DM_REACTION_EMOJIS];
}

export function dmReactionLabel(emoji: string): string | null {
  return II1_DM_REACTION_LABELS[emoji as Ii1DmReactionEmoji] ?? null;
}

export function isAllowedDmReactionEmoji(emoji: string): boolean {
  return (II1_DM_REACTION_EMOJIS as readonly string[]).includes(emoji);
}
