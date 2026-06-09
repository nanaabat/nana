/** URL-safe slug from a title or handle. */
export function slugify(input: string, maxLen = 64): string {
  const s = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLen);
  return s || "project";
}

export function ownerSlugFromEmail(email: string | undefined): string {
  if (!email) return "user";
  const local = email.split("@")[0] ?? "user";
  return slugify(local.replace(/[^a-z0-9]/gi, "-"), 40) || "user";
}

/** Client/server placeholder handles — not real usernames. */
export function isPlaceholderProfileHandle(handle: string | undefined | null): boolean {
  const h = (handle ?? "").trim().toLowerCase();
  return h === "" || h === "you" || h === "user";
}

export function ownerSlugFromUserMetadata(meta: Record<string, unknown> | undefined): string {
  if (!meta) return "user";
  const candidates = [
    meta.preferred_username,
    meta.user_name,
    meta.username,
    meta.name,
  ].filter(Boolean) as string[];
  for (const c of candidates) {
    const s = slugify(String(c).replace(/[^a-z0-9]/gi, "-"), 40);
    if (s && s !== "user") return s;
  }
  return "user";
}
