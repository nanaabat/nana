import { NextResponse } from "next/server";
import { getCareersRole } from "@/lib/careers/careers";
import { sendCareersApplicationNotify } from "@/lib/email/send-careers-application-notify";
import { isResendConfigured } from "@/lib/email/resend";

const MAX_RESUME_BYTES = 5 * 1024 * 1024;

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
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

  const result = await sendCareersApplicationNotify({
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

  if (!result.ok) {
    return NextResponse.json(
      { error: "Could not send application. Try again or email admin@tryesi.com." },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true });
}
