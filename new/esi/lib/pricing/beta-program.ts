/** Public beta program apply via email + intro call (not on /pricing). */
export const betaProgramCopy = {
  kicker: "Paid beta",
  title: "Join the Esi beta",
  lede: "Book a one-hour intro this week (9am-9pm ET), send your application, and get your invite code after we approve.",
  visualCaption: "Beta · intro call · invite",
  applyCta: "Book a time and apply",
  emailLabel: "Your email",
  emailHint: "Studio or school address. We follow up after your call.",
  phoneLabel: "Mobile number",
  phoneHint: "Pick your country code, then enter the rest of your number. Used for Zoom reminders.",
  contactNeedPhone: "Enter a valid mobile number with country code.",
  emailCta: "Send application",
  emailSuccess:
    "Application received. Check your email for the Zoom invite and calendar file. We also text the Zoom link when SMS is configured. After your intro call, we email your invite code if we approve. As a beta member, you get a discount after product release.",
  calendarTitle: "Intro call this week",
  calendarLede: "One-hour slots, 9am-9pm ET. Pick an open time with the Esi team. Slots are shared, so a taken time will not book twice.",
  betaDiscountNote: "As a beta member, you get a discount after product release.",
  calendarBooked: "Intro call booked. Send your application below.",
  calendarMissing: "Scheduling is not set up on this environment yet.",
  calendarLoadError: "Could not load open times. Try again in a moment.",
  calendarBookError: "That time was just taken. Pick another slot.",
  calendarNeedEmail: "Enter your email and mobile number above to book a time.",
  calendarLoading: "Loading open times…",
  calendarEmpty: "No open slots right now. Check back soon.",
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
