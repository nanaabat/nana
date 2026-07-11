import { NextResponse } from "next/server";
import { env } from "@/config/env";
import { getCareersRole } from "@/lib/careers/careers";
import {
  insertCareersApplication,
  markCareersThankYouSent,
} from "@/lib/db/careers-applications";
import { listConfirmedIntroBookings } from "@/lib/db/beta-intro-bookings";
import { sendCareersApplicationNotify } from "@/lib/email/send-careers-application-notify";
import { sendCareersApplicationReceivedEmail } from "@/lib/email/send-careers-application-received";
import { isResendConfigured } from "@/lib/email/resend";
import { listAvailableIntroSlots } from "@/lib/scheduling/beta-intro-slots";

const MAX_RESUME_BYTES = 5 * 1024 * 1024;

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
  const form = await request.formData();

  const roleSlug = String(form.get("roleSlug") ?? "").trim();
  const roleTitle = String(form.get("roleTitle") ?? "").trim();
  const name = String(form.get("name") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const linkedin = String(form.get("linkedin") ?? "").trim();
  const github = String(form.get("github") ?? "").trim();
  const projectNote = String(form.get("projectNote") ?? "").trim();
  const visa = String(form.get("visa") ?? "").trim();
  const referral = String(form.get("referral") ?? "").trim();
  const gender = String(form.get("gender") ?? "").trim();
  const veteran = String(form.get("veteran") ?? "").trim();

  const role = getCareersRole(roleSlug);
  if (!role || role.title !== roleTitle) {
    return NextResponse.json({ error: "Unknown role" }, { status: 400 });
  }
  if (!name || !isValidEmail(email) || !projectNote) {
    return NextResponse.json({ error: "Name, email, and project note are required" }, { status: 400 });
  }
  if (visa !== "yes" && visa !== "no") {
    return NextResponse.json({ error: "Visa sponsorship answer is required" }, { status: 400 });
  }

  let resume: { filename: string; content: string } | null = null;
  const resumeFile = form.get("resume");
  if (resumeFile instanceof File && resumeFile.size > 0) {
    if (resumeFile.size > MAX_RESUME_BYTES) {
      return NextResponse.json({ error: "Resume must be 5 MB or smaller" }, { status: 400 });
    }
    const buffer = Buffer.from(await resumeFile.arrayBuffer());
    resume = {
      filename: resumeFile.name || "resume.pdf",
      content: buffer.toString("base64"),
    };
  }

  if (!isResendConfigured()) {
    return NextResponse.json(
      { error: "Application email is not configured yet. Email admin@tryesi.com directly." },
      { status: 503 },
    );
  }

  const inserted = await insertCareersApplication({
    roleSlug,
    roleTitle,
    name,
    email,
    linkedin,
    github,
    projectNote,
    visa,
    referral,
    gender,
    veteran,
    resumeFilename: resume?.filename ?? null,
  });

  if (!inserted.ok) {
    return NextResponse.json(
      {
        error:
          inserted.reason === "not_configured"
            ? "Applications are not configured yet. Email admin@tryesi.com."
            : "Could not save application. Try again or email admin@tryesi.com.",
      },
      { status: inserted.reason === "not_configured" ? 503 : 502 },
    );
  }

  const notify = await sendCareersApplicationNotify({
    roleSlug,
    roleTitle,
    name,
    email,
    linkedin,
    github,
    projectNote,
    visa,
    referral,
    gender,
    veteran,
    resume,
  });

  if (!notify.ok) {
    return NextResponse.json(
      { error: "Could not send application. Try again or email admin@tryesi.com." },
      { status: 502 },
    );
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
        .slice(0, 5)
        .map((s) => ({ startsAt: s.startsAt, label: formatSlot(s.startsAt) }));
    }
  } catch (e) {
    console.error("[careers/apply] slots", e instanceof Error ? e.message : e);
  }

  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const scheduleUrl = `${base}/careers/${encodeURIComponent(roleSlug)}/apply?applicationId=${encodeURIComponent(inserted.id)}&email=${encodeURIComponent(email)}#schedule`;

  const thankYou = await sendCareersApplicationReceivedEmail({
    name,
    email,
    roleTitle,
    applicationId: inserted.id,
    earliestSlots,
    scheduleUrl,
  });
  if (thankYou.ok) {
    await markCareersThankYouSent(inserted.id);
  } else {
    console.error("[careers/apply] thank-you failed", thankYou.reason, thankYou.detail);
  }

  return NextResponse.json({
    ok: true,
    applicationId: inserted.id,
    thank_you_sent: thankYou.ok,
    earliestSlots,
  });
}
