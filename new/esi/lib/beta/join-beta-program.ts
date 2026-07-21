/** Warm join program: known contacts book a kickoff, pick a path, get a commitment. */

import { PRO_BETA_MONTHLY_USD } from "@/lib/pricing/individual-plans";

export type JoinBetaRole = "beta" | "head_lead";

export type TestWindow = {
  /** ISO weekday: 1=Mon … 7=Sun (matches etParts / testing station). */
  weekday: number;
  /** Hour start in America/New_York, 0-23 */
  hour: number;
};

/** Display order Monday → Sunday. */
export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 7] as const;

export const WEEKDAY_LABELS: Record<number, string> = {
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
  7: "Sunday",
};

export const WEEKDAY_SHORT: Record<number, string> = {
  1: "Mon",
  2: "Tue",
  3: "Wed",
  4: "Thu",
  5: "Fri",
  6: "Sat",
  7: "Sun",
};

/** Preset grid hours (ET). */
export const TEST_WINDOW_PRESET_HOURS = { min: 9, max: 20 } as const;
/** Custom picker hours (ET) — early morning through late evening. */
export const TEST_WINDOW_CUSTOM_HOURS = { min: 6, max: 23 } as const;

export function formatHourLabel(hour: number): string {
  const start = new Date(Date.UTC(2020, 0, 1, hour, 0));
  return start.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
}

export function formatTestWindow(window: TestWindow): string {
  const day = WEEKDAY_LABELS[window.weekday] ?? `Day ${window.weekday}`;
  const start = new Date(Date.UTC(2020, 0, 1, window.hour, 0));
  const end = new Date(Date.UTC(2020, 0, 1, (window.hour + 1) % 24, 0));
  const fmt = (d: Date) =>
    d.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: "UTC",
    });
  return `${day} ${fmt(start)}-${fmt(end)} ET`;
}

/** Current month name in the scheduler timezone (UI only for custom hours). */
export function testHoursMonthLabel(now = new Date()): string {
  return now.toLocaleDateString("en-US", {
    month: "long",
    timeZone: "America/New_York",
  });
}

/** Build Mon–Sun 9am–8pm (1-hour starts) as preset test-time options. */
export function buildTestWindowOptions(): TestWindow[] {
  const out: TestWindow[] = [];
  for (const weekday of WEEKDAY_ORDER) {
    for (let hour = TEST_WINDOW_PRESET_HOURS.min; hour <= TEST_WINDOW_PRESET_HOURS.max; hour++) {
      out.push({ weekday, hour });
    }
  }
  return out;
}

/** Parse weekly test windows: Mon–Sun, hours 0–23 ET. */
export function parseTestWindows(raw: unknown): TestWindow[] {
  if (!Array.isArray(raw)) return [];
  const out: TestWindow[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const weekday = Number((item as { weekday?: unknown }).weekday);
    const hour = Number((item as { hour?: unknown }).hour);
    if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) continue;
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) continue;
    const key = `${weekday}|${hour}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ weekday, hour });
  }
  return out.sort((a, b) => a.weekday - b.weekday || a.hour - b.hour);
}

export function testWindowKey(w: TestWindow): string {
  return `${w.weekday}-${w.hour}`;
}

export const joinBetaProgram = {
  kicker: "Personal invite",
  title: "Join Esi with us",
  lede: "You are on a short list to help end the frustration of losing a design and having to restart. We are building collaboration across design so work stays, teams stay in sync, and design gets closer to everyone. Book a one-hour kickoff this week or next, choose your path, and we send your commitment.",
  storyCard: {
    quote: "Crash. Files regained. Esi.",
    attr: "Founder, T",
  },
  applyCta: "Book your hour",
  emailLabel: "Your email",
  nameLabel: "Your name",
  phoneLabel: "Mobile number",
  phoneHint: "Pick your country code, then enter the rest of your number. Used for Zoom reminders.",
  kickoffTitle: "Pick your one-hour kickoff",
  kickoffLede:
    "Remaining open times this week, plus next week, Monday through Sunday (9am-9pm ET). Past days and times are not shown. One hour with the Esi team. If none of the listed times work, pick another open slot below.",
  kickoffCustomTitle: "None of these work?",
  kickoffCustomLede: "Pick another remaining open time this week or next (same hours, ET).",
  kickoffCustomCta: "Reserve this time",
  kickoffCustomShow: "Choose another open time",
  kickoffCustomHide: "Hide custom picker",
  kickoffThisWeek: "This week (remaining)",
  kickoffNextWeek: "Next week",
  roleTitle: "How do you want in?",
  roleLede: "Select a path. Hover for details on the right.",
  betaRoleTitle: "Beta member",
  betaRoleBody:
    "Use Esi on real work and keep more of the line from past to present. Give feedback, collaborate easily, and help grow the community around design memory.",
  headLeadRoleTitle: "Head Beta Lead",
  headLeadRoleBody:
    "Own a pod. Recruit designers, coach your testers, and help grow the community around durable design memory.",
  betaTestTitle: "When will you test?",
  betaTestLede:
    "Pick weekly hours Monday through Sunday (ET). Commit to at least one hour. Add your own time if the grid does not fit.",
  inviteTitle: "Do you have a beta invite code?",
  inviteLede:
    "If you already have a code, go straight to checkout. If not, request one. We email the Beta Program Agreement to sign first; your invite code comes after you sign and we approve.",
  inviteHaveYes: "Yes, I have a code",
  inviteHaveNo: "No, request a beta code",
  inviteCodeLabel: "Your invite code",
  inviteCodePlaceholder: "Paste your invite code",
  inviteCheckoutCta: "Continue to checkout",
  inviteRequestNote:
    "Next: pick your test hours, submit your application. If we move you forward, we email the agreement to sign; your beta code follows after that.",
  confirmTitle: "Your commitment",
  confirmCta: "Submit application",
  submitHintBeta:
    "This submits your application and beta code request. If we move you forward, you sign the Beta Program Agreement, then we email your invite code.",
  submitHintHeadLead: "This submits your Head Lead application and commitment.",
  successTitle: "You are in",
  successBodyBeta:
    "Application received. Commitment and Zoom invite sent (calendar file attached). We also queued your beta code request. If we move you forward, we email the Beta Program Agreement to sign. Your invite code comes after you sign and we approve.",
  successBodyHeadLead:
    "Application received. Commitment and Zoom invite sent (calendar file attached). We will see you at the kickoff hour you booked.",
  successBody:
    "Application received. Check your email for your commitment and Zoom invite. We will see you at the kickoff hour you booked.",
} as const;

export const joinBetaRoleDetails: Record<
  JoinBetaRole,
  { title: string; points: string[]; note: string }
> = {
  beta: {
    title: "Beta member",
    points: [
      "Book a one-hour kickoff, then commit to weekly test hours that fit you.",
      "Use Esi on real design work: keep more of every save, collaborate without restarting from zero, and send clear feedback.",
      "Help prove that design memory can reach more people. This community is the first step.",
      "Apply for a beta code here. If we move you forward, you sign the Beta Program Agreement, then we email your invite code.",
      `Activate with that code at checkout (Pro Beta $${PRO_BETA_MONTHLY_USD}/mo flat).`,
      "We may share early pricing offers with beta members before general availability. Details will be confirmed in writing if offered.",
    ],
    note: "A good fit if you want to use the product and help us ship, without running a pod.",
  },
  head_lead: {
    title: "Head Beta Lead",
    points: [
      "Own a pod: recruit, onboard, and coach.",
      "Work directly with the founder. Pod of up to 100 members.",
      "Training first, then you bring people in and keep them active.",
      "Grow a community that collaborates across design, so work stops disappearing and restarting.",
    ],
    note: "A good fit if you can reach studios and schools and want to own a pod.",
  },
};

/** Commitment for a normal paid beta person. */
export const betaMemberCommitment = {
  title: "Esi beta member commitment",
  summary:
    "You are joining Esi as a beta member. You help us end the cycle of lost designs and restarts by using the product on real work, collaborating across design, and telling us what breaks, so design memory can reach more people.",
  pledges: [
    "Show up for your booked one-hour kickoff.",
    "Use Esi on real design work during the test hours you pick.",
    "File clear feedback when something fails, confuses, or delights you.",
    "Keep your invite personal. Do not resell or share account access.",
    "Follow fair use and the product limits at /legal/usage-limits.",
  ],
  hoursNote:
    "Your test schedule is the weekly hours you chose above. Start with at least one focused hour.",
  priceNote: `If we move you forward, you sign the Beta Program Agreement first. After that, your beta invite code is emailed to you. Activate at checkout (Pro Beta $${PRO_BETA_MONTHLY_USD}/mo flat). We may share early pricing offers with beta members before general availability. Details will be confirmed in writing if offered.`,
  closing: "Reply to the commitment email if you need to change your kickoff or test hours.",
} as const;

/** Commitment for Head Lead path (sell first). */
export const headLeadJoinCommitment = {
  title: "Esi Head Beta Lead commitment",
  summary:
    "You are joining as a Head Beta Lead. You own a pod: bring designers and studios into Esi, coach your testers, grow the community around durable design memory, and work directly with the founder.",
  pledges: [
    "Show up for your booked one-hour kickoff.",
    "Complete training so you can pitch, onboard, and run a pod.",
    "Recruit and coach the members you bring in.",
    "File weekly feedback from your pod.",
    "Represent Esi honestly on product status, fair use, and support.",
  ],
  hoursNote:
    "Training comes first. After that you run your pod part-time: recruit, onboard, and coach.",
  closing: "Reply to the commitment email if you need to change your kickoff time.",
} as const;
