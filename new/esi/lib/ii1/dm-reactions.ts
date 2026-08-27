/** Allowed emoji reactions on II.I Line (DM) messages. Keep in sync with API validation. */

export const II1_DM_REACTION_EMOJIS = ["❤️", "👍", "😂", "🔥", "😮", "😢"] as const;

export type Ii1DmReactionEmoji = (typeof II1_DM_REACTION_EMOJIS)[number];

export function listAllowedDmReactionEmojis(): string[] {
  return [...II1_DM_REACTION_EMOJIS];
}

export function isAllowedDmReactionEmoji(emoji: string): boolean {
  return (II1_DM_REACTION_EMOJIS as readonly string[]).includes(emoji);
}
