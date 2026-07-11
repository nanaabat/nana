import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  firstNameForGreeting,
  looksLikeEmailLocalPart,
} from "@/lib/email/greeting-name";

type AuthUserLite = {
  id?: string;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
};

function metaDisplayName(meta: Record<string, unknown> | null | undefined): string | null {
  if (!meta) return null;
  for (const key of ["full_name", "name", "display_name"] as const) {
    const v = meta[key];
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return null;
}

async function displayNameFromAuthEmail(email: string): Promise<string | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const authAdmin = admin.auth.admin as {
    getUserByEmail?: (email: string) => Promise<{
      data: { user: AuthUserLite | null };
      error: { message: string } | null;
    }>;
  };

  if (typeof authAdmin.getUserByEmail !== "function") return null;

  try {
    const { data, error } = await authAdmin.getUserByEmail(email);
    if (error || !data.user) return null;
    const fromMeta = metaDisplayName(data.user.user_metadata);
    if (fromMeta && !looksLikeEmailLocalPart(fromMeta, email)) return fromMeta;

    if (data.user.id) {
      const { data: profile } = await admin
        .from("esi_profiles")
        .select("display_name")
        .eq("user_id", data.user.id)
        .maybeSingle();
      const display = (profile as { display_name?: string } | null)?.display_name?.trim();
      if (display && !looksLikeEmailLocalPart(display, email)) return display;
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Resolve the best person name for email greetings, then take the first name.
 * Order: usable provided name → auth/profile display name → email guess → "there".
 */
export async function resolveGreetingFirstName(opts: {
  name?: string | null;
  email: string;
}): Promise<string> {
  const email = opts.email.trim().toLowerCase();
  let display = opts.name?.trim() || "";

  if (!display || looksLikeEmailLocalPart(display, email)) {
    const fromAuth = await displayNameFromAuthEmail(email);
    if (fromAuth) display = fromAuth;
  }

  return firstNameForGreeting(display || null, email);
}
