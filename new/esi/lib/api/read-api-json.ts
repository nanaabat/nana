/**
 * Parse API JSON without throwing — avoids false "Network error" when the
 * gateway returns HTML/empty on 502/504.
 */
export async function readApiJson<T extends Record<string, unknown> = Record<string, unknown>>(
  res: Response,
): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string; code?: string }> {
  const text = await res.text();
  let data: T | null = null;
  if (text.trim()) {
    try {
      data = JSON.parse(text) as T;
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const fromBody =
      data && typeof data === "object"
        ? String(
            (data as { error?: unknown; message?: unknown }).error ??
              (data as { message?: unknown }).message ??
              "",
          ).trim()
        : "";
    const code =
      data && typeof data === "object" && typeof (data as { code?: unknown }).code === "string"
        ? String((data as unknown as { code: string }).code)
        : undefined;

    if (fromBody) {
      return { ok: false, status: res.status, error: fromBody, code };
    }
    if (res.status === 504 || res.status === 408) {
      return {
        ok: false,
        status: res.status,
        error: "The server took too long. Your slot may still be reserved — wait a moment and try again.",
        code: "timeout",
      };
    }
    if (res.status >= 500) {
      return {
        ok: false,
        status: res.status,
        error: "Server error while submitting. Please try again in a moment.",
        code: "server_error",
      };
    }
    return {
      ok: false,
      status: res.status,
      error: `Request failed (HTTP ${res.status}). Try again.`,
      code,
    };
  }

  return { ok: true, data: (data ?? {}) as T };
}
