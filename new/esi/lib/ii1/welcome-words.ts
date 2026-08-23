/**
 * Hero mark word bank: after the living story, spell a short line, then return to II.I.
 * Local rotation (no network) so welcome stays instant.
 */

export const II1_WELCOME_WORDS = [
  "Welcome",
  "Walk in",
  "Fork",
  "Love",
  "Comment",
  "Scrub",
  "Chronicle",
  "Follow",
  "Hello",
  "You're here",
  "Start here",
  "Make process",
  "Look closer",
] as const;

/** Pick a welcome line for the spell phase; II.I is the lockup between spells. */
export function pickIi1WelcomeWord(now = new Date()): string {
  const hour = now.getHours();
  const day = now.getDate() + now.getMonth() * 31;
  const pool: string[] =
    hour < 12
      ? ["Welcome", "Hello", "Walk in", "Start here", "You're here", "Fork", "Chronicle"]
      : hour < 18
        ? ["Welcome", "Look closer", "Fork", "Love", "Comment", "Scrub", "Follow"]
        : ["Welcome", "Chronicle", "You're here", "Love", "Scrub", "Walk in", "Make process"];
  return pool[(day + hour) % pool.length] ?? "Welcome";
}

export const II1_MARK_STORY_MS = 36_000;
export const II1_MARK_WORD_MS = 4_200;
