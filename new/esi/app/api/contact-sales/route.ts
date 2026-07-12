import { after } from "next/server";
import { NextResponse } from "next/server";
import { env } from "@/config/env";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { isContactSalesTopicId } from "@/lib/contact-sales/contact-sales-content";
import { loadBlockingBookings } from "@/lib/scheduling/slot-service";
import {
  insertSalesInquiry,
  markSalesReceivedEmailSent,
} from "@/lib/db/sales-inquiries";
import { sendContactSalesNotify } from "@/lib/email/send-contact-sales-notify";
import { sendContactSalesReceivedEmail } from "@/lib/email/send-contact-sales-received";
import { isResendConfigured } from "@/lib/email/resend";
import { listAvailableIntroSlots } from "@/lib/scheduling/beta-intro-slots";

export const maxDuration = 60;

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
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const email = String(record.email ?? "")
      .trim()
      .toLowerCase();
    const company = String(record.company ?? "").trim();
    const topic = String(record.topic ?? "").trim();
    const message = String(record.message ?? "").trim();

    if (!isValidEmail(email)) {
      return NextResponse.json({ error: "A valid work email is required" }, { status: 400 });
    }
    if (
      !assertPublicIntakeRateLimit({
        request,
        email,
        kind: "contact-sales",
        ipMaxPerMinute: 10,
        emailMaxPerMinute: 4,
      })
    ) {
      return NextResponse.json(
        { error: "Too many messages from this network. Try again shortly." },
        { status: 429 },
      );
    }
    if (!isContactSalesTopicId(topic)) {
      return NextResponse.json({ error: "Select what we can help with" }, { status: 400 });
    }
    if (company.length > 200 || message.length > 4000) {
      return NextResponse.json({ error: "Message is too long" }, { status: 400 });
    }

    if (!isResendConfigured()) {
      return NextResponse.json(
        { error: "Sales email is not configured yet. Please try again later." },
        { status: 503 },
      );
    }

    const inserted = await insertSalesInquiry({ email, company, topic, message });
    if (!inserted.ok) {
      return NextResponse.json(
        {
          error:
            inserted.reason === "not_configured"
              ? "Sales inquiries are not configured yet. Please try again later."
              : "Could not save your message. Please try again.",
        },
        { status: inserted.reason === "not_configured" ? 503 : 502 },
      );
    }

    const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
    const adminInboxUrl = `${base}/admin/application?lane=sales`;
    const scheduleUrl = `${base}/contact-sales/book?token=${encodeURIComponent(inserted.inquiry.book_token)}`;
    const inquiryId = inserted.inquiry.id;

    after(async () => {
      try {
        const notify = await sendContactSalesNotify({
          email,
          company,
          topic,
          message,
          adminInboxUrl,
          inquiryId,
        });
        if (!notify.ok) {
          console.error("[contact-sales] admin notify failed", notify.reason);
        }

        let earliestSlots: { startsAt: string; label: string }[] = [];
        try {
          const existing = await loadBlockingBookings();
          earliestSlots = listAvailableIntroSlots(
            existing.map((b) => ({ host_email: b.host_email, starts_at: b.starts_at })),
            new Date(),
            { startOffsetDays: 0, horizonDays: 14 },
          )
            .slice(0, 5)
            .map((s) => ({ startsAt: s.startsAt, label: formatSlot(s.startsAt) }));
        } catch (e) {
          console.error("[contact-sales] slots", e instanceof Error ? e.message : e);
        }

        const thankYou = await sendContactSalesReceivedEmail({
          email,
          company,
          topic,
          earliestSlots,
          scheduleUrl,
        });
        if (thankYou.ok) {
          await markSalesReceivedEmailSent(inquiryId);
        } else {
          console.error("[contact-sales] thank-you failed", thankYou.reason, thankYou.detail);
        }
      } catch (err) {
        console.error("[contact-sales] background notify failed", err);
      }
    });

    return NextResponse.json({
      ok: true,
      inquiryId,
      bookToken: inserted.inquiry.book_token,
      scheduleUrl,
      notifications_queued: true,
    });
  } catch (err) {
    console.error("[contact-sales] unhandled", err);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}
