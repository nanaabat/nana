import type { TestWindow } from "@/lib/beta/join-beta-program";
import { WEEKDAY_LABELS, formatTestWindow } from "@/lib/beta/join-beta-program";

export type BetaTodoRole = "tester" | "lead";
export type BetaTodoStatus = "todo" | "doing" | "done" | "skipped";

export type BetaTodoTemplate = {
  key: string;
  title: string;
  description: string;
  sort_order: number;
  /** Highlight when testing day is within this many days (inclusive). */
  urgentWithinDays?: number;
};

/** Days ahead to treat a testing day as urgent. */
export const TESTING_DAY_URGENT_WITHIN = 3;

export const TESTER_TODO_TEMPLATES: BetaTodoTemplate[] = [
  {
    key: "sign_agreement",
    title: "Sign the beta agreement",
    description: "Required before testing day. Use the Agreement tab.",
    sort_order: 10,
  },
  {
    key: "install_echo",
    title: "Install Echo / desktop",
    description: "Get Echo running and signed in before your session.",
    sort_order: 20,
    urgentWithinDays: TESTING_DAY_URGENT_WITHIN,
  },
  {
    key: "connect_test",
    title: "Run an Echo ↔ OOO connect test",
    description: "Confirm Rhino/OOO connect works before testing day.",
    sort_order: 30,
    urgentWithinDays: TESTING_DAY_URGENT_WITHIN,
  },
  {
    key: "join_meeting",
    title: "Join your beta meeting",
    description: "Show up for the scheduled intro / office / test call.",
    sort_order: 40,
    urgentWithinDays: TESTING_DAY_URGENT_WITHIN,
  },
  {
    key: "testing_day",
    title: "Complete your testing day",
    description: "Work your assigned window and note anything that feels off.",
    sort_order: 50,
    urgentWithinDays: TESTING_DAY_URGENT_WITHIN,
  },
  {
    key: "first_report",
    title: "Submit your first report",
    description: "Use Report with product area, severity, and repro steps.",
    sort_order: 60,
  },
];

export const LEAD_TODO_TEMPLATES: BetaTodoTemplate[] = [
  {
    key: "cohort_checkin",
    title: "Cohort check-in",
    description: "Ping your pod before the next testing window.",
    sort_order: 10,
    urgentWithinDays: TESTING_DAY_URGENT_WITHIN,
  },
  {
    key: "review_submissions",
    title: "Review new submissions",
    description: "Skim Beta hub / Issue Care for your cohort’s reports.",
    sort_order: 20,
  },
  {
    key: "run_session",
    title: "Run the testing session",
    description: "Host or co-host the live test window.",
    sort_order: 30,
    urgentWithinDays: TESTING_DAY_URGENT_WITHIN,
  },
  {
    key: "follow_up_blockers",
    title: "Follow up on blockers",
    description: "Echo/OOO connect failures, agreement gaps, no-shows.",
    sort_order: 40,
  },
  {
    key: "share_summary",
    title: "Share a short session summary",
    description: "Note what worked, what broke, and who needs help.",
    sort_order: 50,
  },
];

export function templatesForRole(role: BetaTodoRole): BetaTodoTemplate[] {
  return role === "lead" ? LEAD_TODO_TEMPLATES : TESTER_TODO_TEMPLATES;
}

/** Next calendar date (local ET-ish weekday match) for a weekly test window. */
export function nextDateForWeekday(weekday: number, from = new Date()): Date {
  // Convert JS Sunday=0…Saturday=6 → ISO 1=Mon…7=Sun
  const js = from.getDay();
  const isoToday = js === 0 ? 7 : js;
  let delta = weekday - isoToday;
  if (delta < 0) delta += 7;
  if (delta === 0) {
    // Same weekday: if already past evening, roll a week; else today.
    // Keep simple: treat today as valid.
  }
  const d = new Date(from);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + delta);
  return d;
}

export function nextTestingDayFromWindows(
  windows: TestWindow[],
  from = new Date(),
): { date: Date; label: string } | null {
  if (!windows.length) return null;
  let best: { date: Date; label: string } | null = null;
  for (const w of windows) {
    const date = nextDateForWeekday(w.weekday, from);
    const label = formatTestWindow(w);
    if (!best || date.getTime() < best.date.getTime()) {
      best = { date, label };
    }
  }
  return best;
}

export function daysUntil(date: Date, from = new Date()): number {
  const a = new Date(from);
  a.setHours(0, 0, 0, 0);
  const b = new Date(date);
  b.setHours(0, 0, 0, 0);
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

export function formatTestingDayLabel(date: Date): string {
  const weekday = date.getDay() === 0 ? 7 : date.getDay();
  const dayName = WEEKDAY_LABELS[weekday] ?? "";
  return `${dayName} ${date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  })}`;
}

export function isUrgentForTestingDay(
  template: BetaTodoTemplate,
  daysToTesting: number | null,
): boolean {
  if (daysToTesting == null) return false;
  if (daysToTesting < 0) return false;
  const within = template.urgentWithinDays ?? TESTING_DAY_URGENT_WITHIN;
  return daysToTesting <= within;
}
