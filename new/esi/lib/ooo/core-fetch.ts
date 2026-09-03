/**
 * First-party HTTP helpers for OOO Core.
 * Matches Core contract: X-Request-Id, stable error `code` (see ooo/docs/protocol.md).
 */

export type OooCoreErrorBody = {
  error?: string;
  code?: string;
};

export function oooCoreRequestHeaders(input?: {
  bearerToken?: string | null;
  contentType?: string | null;
  requestId?: string;
}): Record<string, string> {
  const headers: Record<string, string> = {
    "X-Request-Id": (input?.requestId?.trim() || crypto.randomUUID()).slice(0, 128),
  };
  if (input?.contentType !== null) {
    headers["Content-Type"] = input?.contentType ?? "application/json";
  }
  const token = input?.bearerToken?.trim();
  if (token) {
    headers.Authorization = token.startsWith("Bearer ") ? token : `Bearer ${token}`;
  }
  return headers;
}

export async function readOooCoreError(res: Response): Promise<OooCoreErrorBody> {
  try {
    const json = (await res.json()) as OooCoreErrorBody;
    return {
      error: typeof json.error === "string" ? json.error : undefined,
      code: typeof json.code === "string" ? json.code : undefined,
    };
  } catch {
    return {};
  }
}
