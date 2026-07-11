import { jsonError, jsonOk } from "@/lib/api/http-error";
import { env } from "@/config/env";
import { insertHeadLeadApplication } from "@/lib/db/head-lead-applications";
import { listConfirmedIntroBookings } from "@/lib/db/beta-intro-bookings";
import { isResendConfigured } from "@/lib/email/resend";
import { sendHeadLeadApplicationNotify } from "@/lib/email/send-head-lead-application-notify";
import { sendHeadLeadApplicationReceivedEmail } from "@/lib/email/send-head-lead-application-received";
import { listAvailableIntroSlots } from "@/lib/scheduling/beta-intro-slots";

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function formatSlot(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: env.ESI_BETA_SCHEDULER_TIMEZONE?.trim() || "America/New_York",
  });
}

export async function POST(request: Request) {
  let body: {
    name?: string;
    email?: string;
    cityTimezone?: string;
    portfolioUrl?: string;
    whyYou?: string;
    networks?: string;
  };

  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const name = body.name?.trim() ?? "";
  const email = (body.email?.trim() ?? "").toLowerCase();
  const cityTimezone = body.cityTimezone?.trim() ?? "";
  const portfolioUrl = body.portfolioUrl?.trim() ?? "";
  const whyYou = body.whyYou?.trim() ?? "";
  const networks = body.networks?.trim() ?? "";

  if (!name || !isValidEmail(email)) {
    return jsonError(request, 400, {
      code: "invalid_contact",
      message: "Name and a valid email are required",
    });
  }
  if (whyYou.length < 20) {
    return jsonError(request, 400, {
      code: "why_too_short",
      message: "Tell us a bit more about why you (at least a few sentences)",
    });
  }
  if (networks.length < 10) {
    return jsonError(request, 400, {
      code: "networks_too_short",
      message: "Describe the networks you can reach",
    });
  }

  const inserted = await insertHeadLeadApplication({
    name,
    email,
    cityTimezone,
    portfolioUrl,
    whyYou,
    networks,
    commitSixMonths: false,
    understandCompAfterCommit: false,
  });

  if (!inserted.ok) {
    if (inserted.reason === "not_configured") {
      return jsonError(request, 503, {
        code: "not_configured",
        message: "Applications are not configured yet. Email admin@tryesi.com.",
      });
    }
    return jsonError(request, 502, {
      code: "db_error",
      message: "Could not save application. Try again or email admin@tryesi.com.",
    });
  }

  let adminNotified = false;
  let receivedSent = false;
  if (isResendConfigured()) {
    const notify = await sendHeadLeadApplicationNotify({
      name,
      email,
      cityTimezone,
      portfolioUrl,
      whyYou,
      networks,
      applicationId: inserted.id,
    });
    adminNotified = notify.ok;

    let earliestSlots: { label: string }[] = [];
    try {
      const existing = await listConfirmedIntroBookings(new Date().toISOString());
      if (existing) {
        earliestSlots = listAvailableIntroSlots(
          existing.map((b) => ({ host_email: b.host_email, starts_at: b.starts_at })),
          new Date(),
          { startOffsetDays: 0, horizonDays: 14 },
        )
          .slice(0, 5)
          .map((s) => ({ label: formatSlot(s.startsAt) }));
      }
    } catch {
      /* best-effort */
    }

    const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
    const received = await sendHeadLeadApplicationReceivedEmail({
      name,
      email,
      earliestSlots,
      scheduleUrl: `${base}/join-beta`,
    });
    receivedSent = received.ok;
    if (!received.ok) {
      console.error("[head-lead-apply] thank-you failed", received.reason, received.detail);
    }
  }

  return jsonOk(request, {
    ok: true,
    id: inserted.id,
    admin_notified: adminNotified,
    received_email_sent: receivedSent,
  });
}
