/** Read human message from ESI JSON API errors (`jsonError` uses `error`, not `message`). */

export function apiErrorMessage(data: unknown, fallback: string): string {
  if (!data || typeof data !== "object") return fallback;
  const row = data as { error?: unknown; message?: unknown };
  if (typeof row.error === "string" && row.error.trim()) return row.error.trim();
  if (typeof row.message === "string" && row.message.trim()) return row.message.trim();
  return fallback;
}
