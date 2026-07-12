/** Warm join program: known contacts book a kickoff, pick a path, get a commitment. */

export type JoinBetaRole = "beta" | "head_lead";

export type TestWindow = {
  /** 1=Mon … 5=Fri */
  weekday: number;
  /** Hour start in America/New_York, 0-23 */
  hour: number;
};

export const WEEKDAY_LABELS: Record<number, string> = {
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
};

export function formatTestWindow(window: TestWindow): string {
  const day = WEEKDAY_LABELS[window.weekday] ?? `Day ${window.weekday}`;
  const start = new Date(Date.UTC(2020, 0, 1, window.hour, 0));
  const end = new Date(Date.UTC(2020, 0, 1, window.hour + 1, 0));
  const fmt = (d: Date) =>
    d.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: "UTC",
    });
  return `${day} ${fmt(start)}-${fmt(end)} ET`;
}

/** Build Mon-Fri 9am-8pm (1-hour starts) as test-time options. */
export function buildTestWindowOptions(): TestWindow[] {
  const out: TestWindow[] = [];
  for (let weekday = 1; weekday <= 5; weekday++) {
    for (let hour = 9; hour <= 20; hour++) {
      out.push({ weekday, hour });
    }
  }
  return out;
}

/** Parse and validate Mon–Fri 9–20 ET one-hour windows. */
export function parseTestWindows(raw: unknown): TestWindow[] {
  if (!Array.isArray(raw)) return [];
  const out: TestWindow[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const weekday = Number((item as { weekday?: unknown }).weekday);
    const hour = Number((item as { hour?: unknown }).hour);
    if (!Number.isInteger(weekday) || weekday < 1 || weekday > 5) continue;
    if (!Number.isInteger(hour) || hour < 9 || hour > 20) continue;
    const key = `${weekday}|${hour}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ weekday, hour });
  }
  return out;
}

export const joinBetaProgram = {
  kicker: "Personal invite",
  title: "Join Esi with us",
  lede: "You are on a short list to help end the frustration of losing a design and having to restart. We are building collaboration across design so work stays, teams stay in sync, and design gets closer to everyone. Book a one-hour kickoff next week, choose your path, and we send your commitment.",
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
  kickoffLede: "Next week. One hour with the Esi team to get you going.",
  roleTitle: "How do you want in?",
  roleLede: "Select a path. Hover for details on the right.",
  betaRoleTitle: "Beta member",
  betaRoleBody:
    "Use Esi on real work and keep more of the line from past to present. Give feedback, collaborate easily, and help grow the community around design memory.",
  headLeadRoleTitle: "Head Beta Lead: contractor pay",
  headLeadRoleBody:
    "Own a pod as an independent contractor. Recruit designers, coach your testers, and get paid per tester you manage under a signed agreement. Rate and terms are in the contract; pay is not guaranteed income.",
  betaTestTitle: "When will you test?",
  betaTestLede:
    "Pick the weekly hours that work for you. Commit to at least one hour. More is better.",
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
      "Activate with that code at checkout ($20/mo during beta).",
      "We may share early pricing offers with beta members before general availability. Details will be confirmed in writing if offered.",
    ],
    note: "A good fit if you want to use the product and help us ship, without running a pod.",
  },
  head_lead: {
    title: "Head Beta Lead: contractor pay",
    points: [
      "Own a pod as an independent contractor: recruit, onboard, and coach.",
      "Get paid for each tester you recruit and manage (rate set in your agreement after screening). Pay is not guaranteed income.",
      "Work directly with the founder. Pod of up to 100 members.",
      "Training first, then you bring people in and keep them active.",
      "Grow a community that collaborates across design, so work stops disappearing and restarting.",
    ],
    note: "A good fit if you can reach studios and schools and want to own a pod. Independent contractor, not an employee.",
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
  priceNote:
    "If we move you forward, you sign the Beta Program Agreement first. After that, your beta invite code is emailed to you. Activate at checkout ($20/mo during beta). We may share early pricing offers with beta members before general availability. Details will be confirmed in writing if offered.",
  closing: "Reply to the commitment email if you need to change your kickoff or test hours.",
} as const;

/** Commitment for Head Lead path (sell first). */
export const headLeadJoinCommitment = {
  title: "Esi Head Beta Lead commitment",
  summary:
    "You are joining as a Head Beta Lead independent contractor. You own a pod and may earn under a signed agreement: bring designers and studios into Esi, coach your testers, grow the community around durable design memory, and work directly with the founder. Pay follows testers you manage; it is not guaranteed income.",
  pledges: [
    "Show up for your booked one-hour kickoff.",
    "Complete training so you can pitch, onboard, and run a pod.",
    "Recruit and coach the members you bring in.",
    "File weekly feedback from your pod.",
    "Represent Esi honestly on product status, fair use, and support.",
  ],
  hoursNote:
    "Training comes first. After that you run your pod part-time and earn based on testers you recruit and manage.",
  payNote: "This is a paid role. You earn for the people you bring and keep active, per your signed agreement.",
  closing: "Reply to the commitment email if you need to change your kickoff time.",
} as const;
