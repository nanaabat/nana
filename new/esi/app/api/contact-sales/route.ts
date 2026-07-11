import { NextResponse } from "next/server";
import { isContactSalesTopicId } from "@/lib/contact-sales/contact-sales-content";
import { sendContactSalesNotify } from "@/lib/email/send-contact-sales-notify";
import { isResendConfigured } from "@/lib/email/resend";

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export async function POST(request: Request) {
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
  if (!isContactSalesTopicId(topic)) {
    return NextResponse.json({ error: "Select what we can help with" }, { status: 400 });
  }
  if (company.length > 200 || message.length > 4000) {
    return NextResponse.json({ error: "Message is too long" }, { status: 400 });
  }

  if (!isResendConfigured()) {
    return NextResponse.json(
      { error: "Sales email is not configured yet. Email support@esi.design directly." },
      { status: 503 },
    );
  }

  const result = await sendContactSalesNotify({ email, company, topic, message });
  if (!result.ok) {
    return NextResponse.json(
      { error: "Could not send message. Try again or email support@esi.design." },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true });
}
