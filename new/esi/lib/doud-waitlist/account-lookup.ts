import { gotrueAnonKey, gotruePublicUrl } from "@/lib/auth/gotrue-session-cookies";

/** True when this GoTrue has the Google provider turned on. A failed check hides the button. */
export async function gotrueGoogleEnabled(): Promise<boolean> {
  const url = gotruePublicUrl();
  const key = gotrueAnonKey();
  if (!url || !key) return false;
  try {
    const res = await fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: key },
      cache: "no-store",
    });
    if (!res.ok) return false;
    const json = (await res.json()) as { external?: { google?: boolean } };
    return json.external?.google === true;
  } catch {
    return false;
  }
}

/** Exact email match against GoTrue admin users. Null when the lookup cannot run. */
export async function gotrueEmailExists(email: string): Promise<boolean | null> {
  const url = gotruePublicUrl();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  if (!url || !key) return null;
  try {
    const res = await fetch(
      `${url}/auth/v1/admin/users?filter=${encodeURIComponent(email)}&page=1&per_page=20`,
      {
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
        },
        cache: "no-store",
      },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { users?: { email?: string }[] };
    const users = Array.isArray(json.users) ? json.users : [];
    return users.some((user) => user.email?.trim().toLowerCase() === email);
  } catch {
    return null;
  }
}
