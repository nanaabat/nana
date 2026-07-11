import { env } from "@/config/env";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { isContactSalesTopicId } from "@/lib/contact-sales/contact-sales-content";
import { listConfirmedIntroBookings } from "@/lib/db/beta-intro-bookings";
import {
  getSalesInquiryById,
  markSalesSlotsSent,
  updateSalesInquiryAdmin,
  type SalesInquiryPriority,
} from "@/lib/db/sales-inquiries";
import { sendContactSalesSlotsEmail } from "@/lib/email/send-contact-sales-received";
import { isResendConfigured } from "@/lib/email/resend";
import { listAvailableIntroSlots } from "@/lib/scheduling/beta-intro-slots";

type RouteContext = { params: Promise<{ id: string }> };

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

export async function POST(request: Request, context: RouteContext) {
  const admin = await getAdminUserOrNull();
  if (!admin) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  const { id } = await context.params;
  let body: {
    action?: string;
    priority?: string;
    notes?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const action = body.action?.trim();
  if (
    action !== "send_slots" &&
    action !== "decline" &&
    action !== "close" &&
    action !== "priority" &&
    action !== "notes"
  ) {
    return jsonError(request, 400, {
      code: "invalid_action",
      message: 'action must be "send_slots", "decline", "close", "priority", or "notes"',
    });
  }

  const inquiry = await getSalesInquiryById(id);
  if (!inquiry) {
    return jsonError(request, 404, { code: "not_found", message: "Inquiry not found" });
  }

  if (action === "send_slots") {
    if (inquiry.status === "booked") {
      return jsonError(request, 409, {
        code: "already_booked",
        message: "Demo already booked — cannot resend slots",
      });
    }
    if (inquiry.status === "declined" || inquiry.status === "closed") {
      return jsonError(request, 410, {
        code: "inquiry_closed",
        message: "Inquiry is closed",
      });
    }
    if (!isResendConfigured()) {
      return jsonError(request, 503, {
        code: "email_not_configured",
        message: "Set ESI_RESEND_API_KEY and ESI_EMAIL_FROM",
      });
    }

    let earliestSlots: { startsAt: string; label: string }[] = [];
    try {
      const existing = await listConfirmedIntroBookings(new Date().toISOString());
      if (existing) {
        earliestSlots = listAvailableIntroSlots(
          existing.map((b) => ({ host_email: b.host_email, starts_at: b.starts_at })),
          new Date(),
          { startOffsetDays: 0, horizonDays: 14 },
        )
          .slice(0, 8)
          .map((s) => ({ startsAt: s.startsAt, label: formatSlot(s.startsAt) }));
      }
    } catch (e) {
      console.error("[admin/sales] slots", e instanceof Error ? e.message : e);
    }

    const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
    const scheduleUrl = `${base}/contact-sales/book?token=${encodeURIComponent(inquiry.book_token)}`;
    const topic = isContactSalesTopicId(inquiry.topic) ? inquiry.topic : "other";

    const sent = await sendContactSalesSlotsEmail({
      email: inquiry.email,
      company: inquiry.company ?? undefined,
      topic,
      earliestSlots,
      scheduleUrl,
    });
    if (!sent.ok) {
      return jsonError(request, 502, {
        code: "email_send_failed",
        message: "Could not send slots email",
      });
    }

    await markSalesSlotsSent(inquiry.id);
    return jsonOk(request, {
      ok: true,
      to: inquiry.email,
      slots_count: earliestSlots.length,
      schedule_url: scheduleUrl,
    });
  }

  if (action === "decline" || action === "close") {
    const result = await updateSalesInquiryAdmin({ id, action });
    if (!result.ok) {
      return jsonError(request, result.reason === "not_found" ? 404 : 502, {
        code: result.reason,
        message: "Could not update inquiry",
      });
    }
    return jsonOk(request, { ok: true, status: action === "decline" ? "declined" : "closed" });
  }

  if (action === "priority") {
    const priority = body.priority === "high" ? "high" : "normal";
    const result = await updateSalesInquiryAdmin({
      id,
      action: "priority",
      priority: priority as SalesInquiryPriority,
    });
    if (!result.ok) {
      return jsonError(request, 502, { code: result.reason, message: "Could not update priority" });
    }
    return jsonOk(request, { ok: true, priority });
  }

  const notes = typeof body.notes === "string" ? body.notes : "";
  const result = await updateSalesInquiryAdmin({ id, action: "notes", notes });
  if (!result.ok) {
    return jsonError(request, 502, { code: result.reason, message: "Could not save notes" });
  }
  return jsonOk(request, { ok: true });
}
