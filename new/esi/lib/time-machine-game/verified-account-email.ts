import { normalizePlayerEmail } from "@/lib/time-machine-game/username";

export const TIME_TRAVEL_ENTER_PATH = "/time-travel/play/enter";

type Account = {
  email?: string | null;
  email_confirmed_at?: string | null;
  identities?: Array<{ provider?: string | null }> | null;
};

/** Email the account provider already confirmed. Unconfirmed addresses stay out. */
export function verifiedAccountEmail(user: Account | null | undefined): string | null {
  if (!user) return null;
  const email = normalizePlayerEmail(user.email ?? "");
  if (!email) return null;
  if (user.email_confirmed_at) return email;
  if (user.identities?.some((row) => row.provider === "google")) return email;
  return null;
}
