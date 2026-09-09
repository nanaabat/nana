/** Safe in-app path for post-login redirect. Client and server safe. */
export function sanitizeLoginNext(path: string | null | undefined): string | null {
  const value = path?.trim();
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\\\u0000-\u0020\u007f]/.test(value)) {
    return null;
  }
  return value;
}
