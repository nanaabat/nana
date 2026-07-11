import { jsonError, jsonOk } from "@/lib/api/http-error";
import { insertHeadLeadApplication } from "@/lib/db/head-lead-applications";
import { isResendConfigured } from "@/lib/email/resend";
import { sendHeadLeadApplicationNotify } from "@/lib/email/send-head-lead-application-notify";
import { sendHeadLeadApplicationReceivedEmail } from "@/lib/email/send-head-lead-application-received";

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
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

    const received = await sendHeadLeadApplicationReceivedEmail({ name, email });
    receivedSent = received.ok;
  }

  return jsonOk(request, {
    ok: true,
    id: inserted.id,
    admin_notified: adminNotified,
    received_email_sent: receivedSent,
  });
}
