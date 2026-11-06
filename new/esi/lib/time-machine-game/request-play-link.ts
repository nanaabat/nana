import { TIME_TRAVEL_ENTER_PATH } from "@/lib/time-machine-game/verified-account-email";

export const PLAY_LINK_MESSAGE = "Check your email. The game opens when you continue from that link.";

async function postIntent(email: string, intent: "signup" | "login") {
  const res = await fetch("/api/auth/email", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, intent, next: TIME_TRAVEL_ENTER_PATH }),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  return { ok: res.ok, error: data.error ?? "Could not send the link." };
}

/** Ask the existing mailbox to prove this address, then land in Time Travel. */
export async function requestPlayEmail(email: string): Promise<{ ok: true } | { ok: false; error: string }> {
  let attempt = await postIntent(email, "signup");
  if (!attempt.ok && /already|registered|exists|sign in/i.test(attempt.error)) {
    attempt = await postIntent(email, "login");
  }
  if (!attempt.ok) return { ok: false, error: attempt.error };
  return { ok: true };
}
