/** Safe in-app path for post-login redirect. Client and server safe. */
export function sanitizeLoginNext(path: string | null | undefined): string | null {
  const value = path?.trim();
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return null;
  }
  return value;
}
