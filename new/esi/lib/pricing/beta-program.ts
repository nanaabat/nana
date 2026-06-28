import { env } from "@/config/env";

/** Public beta program — apply via email + intro call (not on /pricing). */
export const betaProgramCopy = {
  kicker: "Beta testing program",
  title: "Join the Esi beta",
  lede: "Pro is invite-only. Tell us who you are, book a short intro call, and we'll send a code if you're a fit.",
  emailLabel: "Your email",
  emailHint: "Studio or school address — we'll follow up after your call.",
  emailCta: "Send application",
  emailSuccess: "Application received. Book your intro call below — we'll email your invite code after we meet.",
  calendarTitle: "Book your intro call",
  calendarLede: "Pick a time on our open calendar. Zoom link is included in the confirmation.",
  calendarCta: "Open calendar & book",
  calendarMissing: "Calendar booking is not configured yet — we'll email you to schedule.",
  haveCodeLabel: "Already have an invite code?",
  haveCodeCta: "Go to checkout",
  checkoutHref: "/checkout",
  noCodeLabel: "Don't have an invite code?",
  noCodeApplyCta: "Apply for the beta program",
} as const;

export function buildBetaProgramPath(): string {
  return "/beta";
}

export function betaCalendarUrl(): string | null {
  const url = env.ESI_BETA_CALENDAR_URL?.trim() || env.NEXT_PUBLIC_ESI_BETA_CALENDAR_URL?.trim();
  return url || null;
}

/** Cal.com / Calendly embed URL when the booking link supports iframe embed. */
export function betaCalendarEmbedUrl(): string | null {
  const url = betaCalendarUrl();
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("cal.com")) {
      return url.includes("?") ? `${url}&embed=true` : `${url}?embed=true`;
    }
    if (parsed.hostname.includes("calendly.com")) {
      return url.replace(/^https?:\/\//, "https://");
    }
  } catch {
    return null;
  }
  return null;
}
