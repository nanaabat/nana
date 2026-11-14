/** @esi and @doud are the brand profiles the marketing menus open. */
export function isBrandProfileSignupHandle(raw: string | null | undefined): boolean {
  const handle = String(raw ?? "")
    .replace(/^@+/, "")
    .trim()
    .toLowerCase();
  return handle === "esi" || handle === "doud";
}
