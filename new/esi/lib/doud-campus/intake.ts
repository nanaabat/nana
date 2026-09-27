import { composeE164 } from "@/lib/phone/country-codes";
import {
  cleanHandle,
  isDoudCampusDayPair,
  isDoudCampusLevel,
  isDoudCampusTime,
  isEduEmail,
  sanitizeAiIds,
  sanitizeCadIds,
  sanitizeVersionIds,
} from "@/lib/doud-campus/program";
import { schoolById } from "@/lib/doud-campus/schools";

export type DoudCampusIntake = {
  name: string;
  email: string;
  phone: string;
  level: "undergraduate" | "graduate";
  schoolId: string;
  major: string;
  dayPair: "mon_wed" | "tue_thu";
  timeOfDay: "morning" | "afternoon" | "evening";
  cadSoftwares: string[];
  aiTools: string[];
  versioningTools: string[];
  toolsOther: string;
  instagram: string;
  xHandle: string;
  tiktok: string;
  acceptedTerms: true;
};

export function parseDoudCampusIntake(
  raw: unknown,
): { ok: true; value: DoudCampusIntake } | { ok: false; error: string } {
  const body = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const major = String(body.major ?? "").trim();
  const level = String(body.level ?? "").trim();
  const schoolId = String(body.schoolId ?? "").trim();
  const dayPair = String(body.dayPair ?? "").trim();
  const timeOfDay = String(body.timeOfDay ?? "").trim();
  const phone = composeE164(String(body.phoneCountry ?? "US"), String(body.phoneNational ?? ""));
  const toolsOther = String(body.toolsOther ?? "").trim().slice(0, 500);
  const cadSoftwares = sanitizeCadIds(body.cadSoftwares);
  const aiTools = sanitizeAiIds(body.aiTools);
  const versioningTools = sanitizeVersionIds(body.versioningTools);

  if (name.length < 1 || name.length > 200) return { ok: false, error: "Enter your name." };
  if (!isEduEmail(email)) {
    return { ok: false, error: "Use your .edu email. Only students are eligible for this program." };
  }
  if (!phone) return { ok: false, error: "Enter a valid mobile number." };
  if (!isDoudCampusLevel(level)) return { ok: false, error: "Choose undergraduate or graduate." };
  if (!schoolById(schoolId)) return { ok: false, error: "Choose your school." };
  if (major.length < 1 || major.length > 120) return { ok: false, error: "Enter your major." };
  if (!cadSoftwares.length) return { ok: false, error: "Choose the design software you use." };
  if (!aiTools.length) return { ok: false, error: "Choose the AI tools you use, or None." };
  if (!versioningTools.length) return { ok: false, error: "Choose how you version files, or None." };
  if (!isDoudCampusDayPair(dayPair)) return { ok: false, error: "Choose Tuesday and Thursday, or Monday and Wednesday." };
  if (!isDoudCampusTime(timeOfDay)) return { ok: false, error: "Choose Morning, Afternoon, or Evening." };
  if (body.acceptedTerms !== true) {
    return { ok: false, error: "Accept the Terms, Privacy Policy, and Doud Campus Beta Terms." };
  }

  return {
    ok: true,
    value: {
      name,
      email,
      phone,
      level,
      schoolId,
      major,
      dayPair,
      timeOfDay,
      cadSoftwares,
      aiTools,
      versioningTools,
      toolsOther,
      instagram: cleanHandle(body.instagram),
      xHandle: cleanHandle(body.xHandle),
      tiktok: cleanHandle(body.tiktok),
      acceptedTerms: true,
    },
  };
}
