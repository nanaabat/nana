/**
 * Greeting helpers for outbound ESI emails.
 * Prefer a real given name — never the raw email local-part (e.g. "nturkson").
 */

export function titleCaseWord(word: string): string {
  const w = word.trim();
  if (!w) return w;
  return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
}

/** True when `name` is basically the email username, not a person name. */
export function looksLikeEmailLocalPart(name: string, email?: string | null): boolean {
  const raw = name.trim().toLowerCase();
  if (!raw || raw.includes("@")) return true;
  const local = (email?.split("@")[0] ?? "").trim().toLowerCase();
  if (!local) return false;
  const compact = (s: string) => s.replace(/[\s._+-]+/g, "");
  return compact(raw) === compact(local) || raw === local.replace(/[._+-]/g, " ");
}

function firstToken(value: string): string | null {
  const token = value.trim().split(/\s+/).filter(Boolean)[0];
  if (!token || token.length < 2) return null;
  if (!/^[a-zA-Z][a-zA-Z''.-]*$/.test(token)) return null;
  return titleCaseWord(token.replace(/[._+-]+/g, ""));
}

/** Pull a given name from a full display name. Supports "First Last" and "Last, First …". */
export function firstNameFromDisplayName(name: string): string | null {
  const raw = name.trim();
  if (!raw) return null;

  if (raw.includes(",")) {
    const after = raw.split(",").slice(1).join(",").trim();
    if (after) return firstToken(after);
  }

  return firstToken(raw);
}

/** Only when local-part is clearly first.last / first_last — not initials mashups. */
export function firstNameGuessFromEmail(email?: string | null): string | null {
  const local = (email?.split("@")[0] ?? "").trim().toLowerCase();
  if (!local) return null;
  const parts = local.split(/[._+-]+/).filter(Boolean);
  if (parts.length < 2) return null;
  const first = parts[0];
  if (first.length < 2 || first.length > 20) return null;
  if (!/^[a-z]+$/.test(first)) return null;
  return titleCaseWord(first);
}

/**
 * Best first name for "Hi {name},".
 * Falls back to "there" rather than an email username.
 */
export function firstNameForGreeting(
  name?: string | null,
  email?: string | null,
): string {
  const raw = name?.trim() ?? "";
  if (raw && !looksLikeEmailLocalPart(raw, email)) {
    const fromName = firstNameFromDisplayName(raw);
    if (fromName) return fromName;
  }
  return firstNameGuessFromEmail(email) ?? "there";
}
