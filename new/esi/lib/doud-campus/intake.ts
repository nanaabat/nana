import { composeE164 } from "@/lib/phone/country-codes";
import {
  cleanHandle,
  finishEduEmail,
  isDoudCampusDayPair,
  isDoudCampusLevel,
  isDoudCampusTime,
  sanitizeAiIds,
  sanitizeCadIds,
  sanitizeVersionIds,
} from "@/lib/doud-campus/program";
import { DOUD_CAMPUS_DEFAULT_COHORT, doudCampusCohort } from "@/lib/doud-campus/cohort-terms";
import { schoolById } from "@/lib/doud-campus/schools";

export type DoudCampusIntake = {
  name: string;
  email: string;
  phone: string;
  level: "undergraduate" | "graduate";
  schoolId: string;
  major: string;
  timeRanks: string[];
  dayPair: "tue_thu" | "mon_wed";
  timeOfDay: "h0900" | "h1000" | "h1300" | "h1400" | "h1800" | "h1900";
  cadSoftwares: string[];
  aiTools: string[];
  versioningTools: string[];
  toolsOther: string;
  instagram: string;
  xHandle: string;
  tiktok: string;
  termId: "fall-2027" | "spring-2028";
  acceptedTerms: true;
};

export function parseDoudCampusIntake(
  raw: unknown,
): { ok: true; value: DoudCampusIntake } | { ok: false; error: string } {
  const body = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const name = String(body.name ?? "").trim();
  const email = finishEduEmail(String(body.email ?? ""));
  const major = String(body.major ?? "").trim();
  const level = String(body.level ?? "").trim();
  const schoolId = String(body.schoolId ?? "").trim();
  const timeOfDay = String(body.timeOfDay ?? "").trim();
  const dayPair = String(body.dayPair ?? "").trim();
  const phone = composeE164(String(body.phoneCountry ?? "US"), String(body.phoneNational ?? ""));
  const toolsOther = String(body.toolsOther ?? "").trim().slice(0, 500);
  const cadSoftwares = sanitizeCadIds(body.cadSoftwares);
  const aiTools = sanitizeAiIds(body.aiTools);
  const versioningTools = sanitizeVersionIds(body.versioningTools);

  if (name.length < 1 || name.length > 200) return { ok: false, error: "Enter your name." };
  if (!email) {
    return { ok: false, error: "Enter your school email. We add .edu." };
  }
  if (!phone) return { ok: false, error: "Enter a valid mobile number." };
  if (!isDoudCampusLevel(level)) return { ok: false, error: "Choose undergraduate or graduate." };
  if (!schoolById(schoolId)) return { ok: false, error: "Choose your school." };
  if (major.length < 1 || major.length > 120) return { ok: false, error: "Enter your major." };
  if (!cadSoftwares.length) return { ok: false, error: "Choose the design software you use." };
  if (!aiTools.length) return { ok: false, error: "Choose the AI tools you use, or None." };
  if (!versioningTools.length) return { ok: false, error: "Choose how you version files, or None." };
  if (!isDoudCampusDayPair(dayPair)) {
    return { ok: false, error: "Choose Tuesday and Thursday, or Monday and Wednesday." };
  }
  if (!isDoudCampusTime(timeOfDay)) {
    return { ok: false, error: "Choose a meeting hour." };
  }
  if (body.age18 !== true) return { ok: false, error: "Confirm that you are 18 or older." };
  if (body.acceptedTerms !== true) {
    return { ok: false, error: "Agree to the Terms of Service and Privacy Policy." };
  }
  const requestedTerm = String(body.termId ?? "").trim();
  const term = doudCampusCohort(requestedTerm || DOUD_CAMPUS_DEFAULT_COHORT);
  if (!term) return { ok: false, error: "Choose Fall 2027 or Spring 2028." };

  return {
    ok: true,
    value: {
      name,
      email,
      phone,
      level,
      schoolId,
      major,
      timeRanks: [],
      dayPair,
      timeOfDay,
      cadSoftwares,
      aiTools,
      versioningTools,
      toolsOther,
      instagram: cleanHandle(body.instagram),
      xHandle: cleanHandle(body.xHandle),
      tiktok: cleanHandle(body.tiktok),
      termId: term.id,
      acceptedTerms: true,
    },
  };
}
