const RESERVED = new Set(["doud", "doudt", "admin", "esi", "support", "system", "guest"]);

/**
 * Longer slurs and profanity, matched inside the folded name.
 * Short or ambiguous words are exact-only so names like cocktail and therapist stay usable.
 */
const STEMS = [
  "fuck",
  "fuk",
  "fck",
  "fvck",
  "phuck",
  "shit",
  "sht",
  "bitch",
  "cunt",
  "pussy",
  "asshole",
  "nigger",
  "nigga",
  "faggot",
  "retard",
  "tranny",
  "whore",
  "slut",
  "porn",
  "nazi",
  "kike",
  "chink",
  "dick",
];

const EXACT = new Set(["cock", "cocks", "fag", "fags", "spic", "cum", "rape", "raped", "rapist"]);

const LEET: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
};

export type ClickUsernameIssue = "empty" | "shape" | "reserved" | "profanity";

export function normalizeClickUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

/** Fold leetspeak and underscores so a slur cannot hide inside the name. */
export function foldClickUsername(username: string): string {
  let out = "";
  for (const char of username) out += LEET[char] ?? char;
  return out.replace(/_/g, "");
}

export function clickUsernameIsBlocked(username: string): boolean {
  const folded = foldClickUsername(username);
  if (!folded) return false;
  if (EXACT.has(folded)) return true;
  return STEMS.some((stem) => folded.includes(stem));
}

/**
 * Public click-game names: 3 to 16 chars, letters, numbers, and underscore.
 * At least one letter or number. Comparison is case-insensitive.
 */
export function validateClickUsername(
  raw: string,
): { ok: true; username: string } | { ok: false; reason: ClickUsernameIssue } {
  const username = normalizeClickUsername(raw);
  if (!username) return { ok: false, reason: "empty" };
  if (!/^(?=.*[a-z0-9])[a-z0-9_]{3,16}$/.test(username)) return { ok: false, reason: "shape" };
  const folded = foldClickUsername(username);
  if (RESERVED.has(username) || RESERVED.has(folded)) return { ok: false, reason: "reserved" };
  if (clickUsernameIsBlocked(username)) return { ok: false, reason: "profanity" };
  return { ok: true, username };
}

export function clickUsernameMessage(reason: ClickUsernameIssue): string {
  if (reason === "reserved") return "That name is reserved.";
  if (reason === "profanity") return "Pick another name.";
  return "Use 3 to 16 letters, numbers, or underscore.";
}
