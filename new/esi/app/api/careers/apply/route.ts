import { after } from "next/server";
import { NextResponse } from "next/server";
import { env } from "@/config/env";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { createCareersBookToken } from "@/lib/careers/book-token";
import { getCareersRole } from "@/lib/careers/careers";
import {
  insertCareersApplication,
  markCareersThankYouSent,
} from "@/lib/db/careers-applications";
import {
  CAREERS_RESUME_MAX_BYTES,
  uploadCareersResume,
} from "@/lib/db/careers-resumes";
import { sendCareersApplicationNotify } from "@/lib/email/send-careers-application-notify";
import { sendCareersApplicationReceivedEmail } from "@/lib/email/send-careers-application-received";
import { isResendConfigured } from "@/lib/email/resend";
import {
  getCareersInterviewDurationMinutes,
  listAvailableCareersInterviewSlots,
} from "@/lib/scheduling/careers-interview";
import { loadBlockingBookings } from "@/lib/scheduling/slot-service";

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

    if (
      !assertPublicIntakeRateLimit({
        request,
        email,
        kind: "careers-apply",
        ipMaxPerMinute: 8,
        emailMaxPerMinute: 3,
      })
    ) {
      return NextResponse.json(
        { error: "Too many applications from this network. Try again shortly." },
        { status: 429 },
      );
    }

    const role = getCareersRole(roleSlug);
    if (!role || role.title !== roleTitle) {
      return NextResponse.json({ error: "Unknown role" }, { status: 400 });
    }
    if (!name || !isValidEmail(email) || !projectNote) {
      return NextResponse.json(
        { error: "Name, email, and project note are required" },
        { status: 400 },
      );
    }
    if (visa !== "yes" && visa !== "no") {
      return NextResponse.json({ error: "Visa sponsorship answer is required" }, { status: 400 });
    }

    const resumeFile = form.get("resume");
    if (!(resumeFile instanceof File) || resumeFile.size <= 0) {
      return NextResponse.json({ error: "Resume is required (PDF, DOC, or DOCX)" }, { status: 400 });
    }
    if (resumeFile.size > CAREERS_RESUME_MAX_BYTES) {
      return NextResponse.json({ error: "Resume must be 5 MB or smaller" }, { status: 400 });
    }

    let resumeUpload: {
      storage_path: string;
      content_type: string;
      bytes: number;
      filename: string;
      contentBase64: string;
    };
    try {
      const buffer = Buffer.from(await resumeFile.arrayBuffer());
      const uploaded = await uploadCareersResume({
        bytes: buffer,
        contentType: resumeFile.type || "application/octet-stream",
        filename: resumeFile.name || "resume.pdf",
      });
      resumeUpload = {
        ...uploaded,
        filename: resumeFile.name || "resume.pdf",
        contentBase64: buffer.toString("base64"),
      };
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not upload resume";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    if (!isResendConfigured()) {
      return NextResponse.json(
        { error: "Application email is not configured yet. Please try again later." },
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
      visa: visa as "yes" | "no",
      referral,
      gender,
      veteran,
      resumeFilename: resumeUpload.filename,
      resumeStoragePath: resumeUpload.storage_path,
      resumeContentType: resumeUpload.content_type,
      resumeBytes: resumeUpload.bytes,
    });

    if (!inserted.ok) {
      return NextResponse.json(
        {
          error:
            inserted.reason === "not_configured"
              ? "Applications are not configured yet. Please try again later."
              : "Could not save application. Please try again.",
        },
        { status: inserted.reason === "not_configured" ? 503 : 502 },
      );
    }

    let earliestSlots: { startsAt: string; label: string }[] = [];
    try {
      const existing = await loadBlockingBookings();
      earliestSlots = listAvailableCareersInterviewSlots(
        existing.map((b) => ({
          host_email: b.host_email,
          starts_at: b.starts_at,
          ends_at: b.ends_at,
        })),
        new Date(),
        {
          startOffsetDays: 0,
          horizonDays: 14,
          durationMinutes: getCareersInterviewDurationMinutes(1),
          maxSlots: 8,
        },
      ).map((s) => ({ startsAt: s.startsAt, label: formatSlot(s.startsAt) }));
    } catch (e) {
      console.error("[careers/apply] slots", e instanceof Error ? e.message : e);
    }

    const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
    const bookToken = createCareersBookToken({
      applicationId: inserted.id,
      email,
    });
    const scheduleUrl = bookToken
      ? `${base}/careers/${encodeURIComponent(roleSlug)}/apply?applicationId=${encodeURIComponent(inserted.id)}&email=${encodeURIComponent(email)}&bookToken=${encodeURIComponent(bookToken)}#schedule`
      : `${base}/careers/${encodeURIComponent(roleSlug)}/apply?applicationId=${encodeURIComponent(inserted.id)}&email=${encodeURIComponent(email)}#schedule`;
    const applicationId = inserted.id;
    const slotsForEmail = earliestSlots;

    after(async () => {
      try {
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
          resume: {
            filename: resumeUpload.filename,
            content: resumeUpload.contentBase64,
          },
        });
        if (!notify.ok) {
          console.error("[careers/apply] admin notify failed", notify.reason);
        }

        const thankYou = await sendCareersApplicationReceivedEmail({
          name,
          email,
          roleTitle,
          applicationId,
          earliestSlots: slotsForEmail,
          scheduleUrl,
        });
        if (thankYou.ok) {
          await markCareersThankYouSent(applicationId);
        } else {
          console.error("[careers/apply] thank-you failed", thankYou.reason, thankYou.detail);
        }
      } catch (err) {
        console.error("[careers/apply] background notify failed", err);
      }
    });

    return NextResponse.json({
      ok: true,
      applicationId,
      // Same-session schedule UI needs the token; also emailed in scheduleUrl.
      bookToken: bookToken ?? undefined,
      notifications_queued: true,
      earliestSlots,
    });
  } catch (err) {
    console.error("[careers/apply] unhandled", err);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}
