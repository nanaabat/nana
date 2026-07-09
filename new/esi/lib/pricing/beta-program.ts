import { env } from "@/config/env";

/** Public beta program — apply via email + intro call (not on /pricing). */
export const betaProgramCopy = {
  kicker: "Beta testing program",
  title: "Join the Esi beta",
  lede: "Pro is invite-only. Enter your email, book a short intro call, then send your application.",
  visualCaption: "Beta · intro call · pro",
  applyCta: "Start application",
  emailLabel: "Your email",
  emailHint: "Studio or school address — we'll follow up after your call.",
  emailCta: "Send application",
  emailSuccess:
    "Application received. We'll email your invite code after we meet on the intro call.",
  calendarTitle: "Intro call",
  calendarLede: "Pick the soonest open slot — calls are with the Esi team.",
  calendarBooked: "Intro call booked — you can send your application below.",
  calendarMissing: "Scheduling isn't set up on this environment yet.",
  calendarLoadError: "Couldn't load open times — try again in a moment.",
  calendarBookError: "That time was just taken. Pick another slot.",
  calendarNeedEmail: "Enter your email above to book a time.",
  calendarLoading: "Loading open times…",
  calendarEmpty: "No open slots right now — check back soon.",
  calendarPick: "Pick a time",
  calendarConfirming: "Booking…",
  calendarChange: "Choose a different time",
  submitNeedCall: "Book an intro call above before sending your application.",
  submitNeedEmail: "Enter a valid email address.",
  haveCodeLabel: "Already have an invite code?",
  haveCodeCta: "Go to checkout",
  checkoutHref: "/checkout",
  noCodeLabel: "Don't have an invite code?",
  noCodeApplyCta: "Apply for the beta program",
} as const;

export function buildBetaProgramPath(next?: string): string {
  if (!next?.trim()) return "/beta";
  return `/beta?next=${encodeURIComponent(next)}`;
}
