import { config } from "@/lib/config";
import { getAccessToken } from "@/lib/auth";

export type MorphoProfile = {
  handle: string;
  displayName: string;
  bio: string;
  tagline: string;
  avatarUrl?: string;
};

export type ProfileApiState = {
  public: MorphoProfile;
  publicUrl?: string | null;
  onboardingComplete?: boolean;
};

async function authHeaders(extra?: HeadersInit): Promise<HeadersInit> {
  const token = await getAccessToken();
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (extra) {
    const e = new Headers(extra);
    e.forEach((value, key) => {
      headers[key] = value;
    });
  }
  return headers;
}

export async function fetchProfile(): Promise<ProfileApiState> {
  const res = await fetch(`${config.apiUrl}/api/profile`, {
    method: "GET",
    headers: await authHeaders(),
  });
  const json = (await res.json().catch(() => ({}))) as ProfileApiState & {
    error?: string;
    message?: string;
  };
  if (!res.ok) {
    throw new Error(json.message || json.error || `Profile failed (${res.status})`);
  }
  return json;
}

export type TimorphPayload = {
  caption: string;
  visibility: "public" | "private";
  uri: string;
  mimeType?: string | null;
  fileName?: string | null;
  viewRatio?: "portrait" | "landscape" | "story";
  kind?: "media" | "behind";
};

/** POST multipart to existing /api/moments (Bearer auth). Media must stay under 2 MB. */
export async function postTimorph(payload: TimorphPayload): Promise<unknown> {
  const form = new FormData();
  form.append("caption", payload.caption.trim());
  form.append("visibility", payload.visibility);
  form.append("kind", payload.kind ?? "media");
  if (payload.viewRatio) form.append("viewRatio", payload.viewRatio);

  const name = payload.fileName || (payload.mimeType?.startsWith("video/") ? "timorph.mp4" : "timorph.jpg");
  form.append("file", {
    uri: payload.uri,
    name,
    type: payload.mimeType || "image/jpeg",
  } as unknown as Blob);

  const res = await fetch(`${config.apiUrl}/api/moments`, {
    method: "POST",
    headers: await authHeaders(),
    body: form,
  });
  const json = (await res.json().catch(() => ({}))) as {
    moment?: unknown;
    error?: string;
    message?: string;
    code?: string;
  };
  if (!res.ok) {
    throw new Error(json.message || json.error || `Timorph failed (${res.status})`);
  }
  return json.moment;
}
