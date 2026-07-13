/** Public beta program apply via email + intro call (not on /pricing). */
export const betaProgramCopy = {
  kicker: "Paid beta",
  title: "Join the Esi beta",
  lede: "Design should not vanish into a bad save, a lost folder, or a restart from zero. Esi keeps your work on one timeline so you can collaborate across design without starting over. This beta community is the first step toward making that memory easier to reach. Book a one-hour intro this week Monday through Sunday (9am-9pm ET), tell us which CAD and versioning tools you use, pick your weekly test hours, then request an invite code or check out if you already have one.",
  visualCaption: "Beta · intro call · invite",
  applyCta: "Book a time and apply",
  emailLabel: "Your email",
  nameLabel: "Your name",
  nameHint: "First and last name is fine.",
  emailHint: "Studio or school address. We follow up after your call.",
  phoneLabel: "Mobile number",
  phoneHint: "Pick your country code, then enter the rest of your number. Used for Zoom reminders.",
  contactNeedPhone: "Enter a valid mobile number with country code.",
  emailCta: "Send application",
  emailSuccess:
    "Application received. Check your email for the Zoom invite and calendar file. We also text the Zoom link when SMS is configured. If we move you forward, we email the Beta Program Agreement to sign; your invite code comes after that. We may share early pricing offers with beta members before general availability; details will be confirmed in writing if offered.",
  calendarTitle: "Intro call this week",
  calendarLede:
    "One-hour slots Monday through Sunday, 9am-9pm ET. Pick an open time with the Esi team. Choosing a time reserves it across our calendar while you finish applying.",
  betaDiscountNote:
    "Beta performance can earn early pricing offers (see Admin → Performance tester ladder). Details are confirmed in writing before any discount is applied at checkout.",
  calendarBooked: "Time reserved. Finish and submit your application below.",
  calendarSelectedHint:
    "This time is held for you while you finish. If the hold expires or someone else confirms first, you will pick a new slot.",
  calendarMissing: "Scheduling is not set up on this environment yet.",
  calendarLoadError: "Could not load open times. Try again in a moment.",
  calendarBookError: "That time was just taken. Pick another slot.",
  calendarNeedEmail: "Enter your name, email, and mobile number above to book a time.",
  calendarLoading: "Loading open times…",
  calendarEmpty: "No open slots right now. Check back soon.",
  calendarPick: "Pick a time",
  calendarConfirming: "Booking…",
  calendarChange: "Choose a different time",
  submitNeedCall: "Pick an intro time above before sending your application.",
  submitNeedName: "Enter your name.",
  submitNeedEmail: "Enter a valid email address.",
  toolsTitle: "Your design tools",
  toolsLede:
    "Select every CAD or design app you use. Then tell us how you version or sync files today.",
  cadLabel: "CAD and design software",
  cadHint: "Select all that apply.",
  versioningLabel: "Versioning, PDM, or file sync",
  versioningHint: "Select all that apply, or None if you mostly use local folders.",
  toolsOtherLabel: "Anything else we should know?",
  toolsOtherPlaceholder: "Other apps, plugins, or how your studio shares files",
  toolsNeedCad: "Select at least one CAD or design app.",
  toolsNeedVersioning: "Select at least one versioning or file sync option.",
  testHoursTitle: "When will you test?",
  testHoursLede:
    "Pick weekly hours Monday through Sunday (ET). Commit to at least one hour. Add your own time if the grid does not fit.",
  testHoursNeed: "Pick at least one weekly test hour.",
  inviteTitle: "Do you have a beta invite code?",
  inviteLede:
    "If you already have a code, go straight to checkout. If not, apply here. We email the Beta Program Agreement to sign first; your invite code comes after you sign and we approve.",
  inviteHaveYes: "Yes, I have a code",
  inviteHaveNo: "No, request a code",
  inviteCodeLabel: "Your invite code",
  inviteCodePlaceholder: "Paste your invite code",
  inviteCheckoutCta: "Continue to checkout",
  inviteNeedCode: "Enter your invite code to continue.",
  inviteNeedChoice: "Choose whether you already have an invite code.",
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
