/** Shared success copy after joining the open waitlist (/?ref= share links unchanged). */
export const WAITLIST_REFERRAL_INVITE_LINE = "Invite 3 friends to move up the line.";

const REFERRAL_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/** Short public code. 6 to 16 lowercase letters or digits, no ambiguous characters required. */
const REFERRAL_CODE_RE = /^[a-z0-9]{6,16}$/;

export function normalizeWaitlistRef(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.trim().toLowerCase();
  return REFERRAL_CODE_RE.test(code) ? code : null;
}

/** Lands back on the open waitlist and attributes the referrer. */
export function waitlistSharePath(code: string): string {
  return `/waitlist?ref=${encodeURIComponent(code)}`;
}

/** Marketing tiers share back onto the page that joined them. */
export function waitlistSharePathForTier(tier: string, code: string): string {
  if (tier === "sneak-peek") return `/sneak-peek?ref=${encodeURIComponent(code)}`;
  if (tier === "becoming-doud") return `/becoming-doud?ref=${encodeURIComponent(code)}`;
  return waitlistSharePath(code);
}

export function newWaitlistReferralCode(random: () => number = Math.random): string {
  let code = "";
  for (let i = 0; i < 8; i += 1) {
    const index = Math.floor(random() * REFERRAL_ALPHABET.length) % REFERRAL_ALPHABET.length;
    code += REFERRAL_ALPHABET[index];
  }
  return code;
}
