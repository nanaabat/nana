import { getTesterProfileByEmail } from "@/lib/db/beta-tester-profiles";
import { listUpcomingTestSessions } from "@/lib/beta/upcoming-test-sessions";
import { sendNextTestSessionsEmail } from "@/lib/email/send-next-test-sessions";
import { isResendConfigured } from "@/lib/email/resend";
import type { TestWindow } from "@/lib/beta/join-beta-program";

const DEFAULT_LIMIT = 5;

/**
 * Load the tester's weekly windows and email concrete next dates/times.
 * Safe to call from mark-done / post-meeting paths; no-ops when Resend is off.
 */
export async function notifyTesterNextSessions(input: {
  email: string;
  name?: string | null;
  windows?: TestWindow[] | null;
  now?: Date;
  limit?: number;
}): Promise<
  | { ok: true; count: number }
  | { ok: false; reason: string }
> {
  if (!isResendConfigured()) {
    return { ok: false, reason: "email_not_configured" };
  }

  const email = input.email.trim().toLowerCase();
  if (!email) return { ok: false, reason: "missing_email" };

  let windows = input.windows ?? null;
  let name = input.name ?? null;
  if (!windows) {
    const profile = await getTesterProfileByEmail(email);
    windows = profile?.test_windows ?? [];
    if (!name) name = profile?.name ?? null;
  }

  const sessions = listUpcomingTestSessions(
    windows,
    input.now ?? new Date(),
    input.limit ?? DEFAULT_LIMIT,
  );

  const sent = await sendNextTestSessionsEmail({
    email,
    name,
    sessions,
  });
  if (!sent.ok) return { ok: false, reason: sent.reason };
  return { ok: true, count: sessions.length };
}
