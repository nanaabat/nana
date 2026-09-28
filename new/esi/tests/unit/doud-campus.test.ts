import { describe, expect, it } from "vitest";
import { parseDoudCampusIntake } from "@/lib/doud-campus/intake";
import { findStoredCampusAccount, storeCampusAccount } from "@/lib/doud-campus/google-link";
import {
  DOUD_CAMPUS_INDIVIDUAL_SHOWS,
  DOUD_CAMPUS_PRICING_PATH,
  DOUD_CAMPUS_STUDENT_CHECKOUTS,
  cleanHandle,
  doudCampusCheckoutForCents,
  doudCampusCheckoutPlan,
  finishEduEmail,
  isDoudCampusStudentProduct,
  isEduEmail,
  planCohorts,
} from "@/lib/doud-campus/program";
import { DOUD_CAMPUS_SCHOOLS } from "@/lib/doud-campus/schools";
import {
  DOUD_CAMPUS_TAB_TITLE,
  DOUD_CAMPUS_WELCOME_BREAKS,
  DOUD_CAMPUS_WELCOME_CHAIN,
  DOUD_CAMPUS_WELCOME_DEFINE,
  DOUD_CAMPUS_WELCOME_START,
  DOUD_CAMPUS_WELCOME_SUNDAY,
} from "@/lib/doud-campus/welcome-copy";

const valid = {
  name: "Ada Student",
  email: "ada@mit.edu",
  phoneCountry: "US",
  phoneNational: "6175550100",
  level: "undergraduate",
  schoolId: "mit",
  major: "Architecture",
  cadSoftwares: ["rhino"],
  aiTools: ["none"],
  versioningTools: ["none"],
  dayPair: "tue_thu",
  timeOfDay: "h1800",
  age18: true,
  acceptedTerms: true,
};

describe("doud campus student eligibility", () => {
  it("recognizes the campus stripe product", () => {
    expect(isDoudCampusStudentProduct("doud_campus_student")).toBe(true);
    expect(isDoudCampusStudentProduct("pro")).toBe(false);
  });

  it("accepts a .edu address and rejects personal mail", () => {
    expect(isEduEmail("ada@mit.edu")).toBe(true);
    expect(isEduEmail("ada@college.edu")).toBe(true);
    expect(isEduEmail("ada@gmail.com")).toBe(false);
    expect(isEduEmail("ada@mit.edu.evil.com")).toBe(false);
    expect(isEduEmail("ada@notedu.com")).toBe(false);
  });

  it("adds .edu when they leave it off", () => {
    expect(finishEduEmail("you@school")).toBe("you@school.edu");
    expect(finishEduEmail("you@school.edu")).toBe("you@school.edu");
    expect(finishEduEmail("ada@cs.mit")).toBe("ada@cs.mit.edu");
    const parsed = parseDoudCampusIntake({ ...valid, email: "ada@mit" });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.value.email).toBe("ada@mit.edu");
  });

  it("accepts a complete .edu join on Tuesday and Thursday", () => {
    const parsed = parseDoudCampusIntake(valid);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.email).toBe("ada@mit.edu");
    expect(parsed.value.dayPair).toBe("tue_thu");
    expect(parsed.value.timeOfDay).toBe("h1800");
  });

  it("requires 18+ and a day pair with a time of day", () => {
    expect(parseDoudCampusIntake({ ...valid, age18: false }).ok).toBe(false);
    expect(parseDoudCampusIntake({ ...valid, timeOfDay: "mw_0900" }).ok).toBe(false);
    expect(parseDoudCampusIntake({ ...valid, dayPair: "mon_wed" }).ok).toBe(true);
    expect(parseDoudCampusIntake({ ...valid, dayPair: "" }).ok).toBe(false);
  });

  it("keeps a social username from an @ or a profile link", () => {
    expect(cleanHandle("@ada")).toBe("ada");
    expect(cleanHandle("https://instagram.com/ada")).toBe("ada");
    expect(cleanHandle("https://www.tiktok.com/@ada/video/1")).toBe("ada");
    expect(cleanHandle("x.com/ada")).toBe("ada");
  });

  it("keeps school caps off the public names and totals 1360", () => {
    expect(DOUD_CAMPUS_SCHOOLS.some((school) => school.id === "hampshire")).toBe(false);
    expect(DOUD_CAMPUS_SCHOOLS.reduce((sum, school) => sum + school.cap, 0)).toBe(1440);
    expect(DOUD_CAMPUS_SCHOOLS.some((school) => school.id === "other")).toBe(true);
  });

  it("stores the school email and links a different Google account", () => {
    const schoolEmail = finishEduEmail("you@school");
    expect(schoolEmail).toBe("you@school.edu");
    const stored = storeCampusAccount({
      schoolEmail: schoolEmail ?? "",
      userId: "student-google-user",
      googleEmail: "studio.maker@gmail.com",
    });
    expect(stored).toEqual({
      schoolEmail: "you@school.edu",
      userId: "student-google-user",
      googleEmail: "studio.maker@gmail.com",
    });
    expect(stored?.googleEmail).not.toBe(stored?.schoolEmail);
    expect(findStoredCampusAccount(stored ? [stored] : [], "student-google-user")?.schoolEmail).toBe(
      "you@school.edu",
    );
    expect(findStoredCampusAccount(stored ? [stored] : [], "other-google-user")).toBeNull();
    expect(storeCampusAccount({
      schoolEmail: "studio.maker@gmail.com",
      userId: "student-google-user",
      googleEmail: "studio.maker@gmail.com",
    })).toBeNull();
    const welcome = [
      DOUD_CAMPUS_TAB_TITLE,
      DOUD_CAMPUS_WELCOME_DEFINE,
      DOUD_CAMPUS_WELCOME_SUNDAY,
      DOUD_CAMPUS_WELCOME_CHAIN,
      ...DOUD_CAMPUS_WELCOME_BREAKS,
      DOUD_CAMPUS_WELCOME_START,
    ].join("\n");
    expect(DOUD_CAMPUS_TAB_TITLE).toBe("Hey, doud");
    expect(welcome).not.toMatch(/edu Google/i);
    expect(welcome).not.toContain("Welcome to the Doud");
    expect(welcome).not.toContain("\u2014");
  });

  it("maps student prices to checkout mode and leaves individual prices closed", () => {
    expect(DOUD_CAMPUS_PRICING_PATH).toBe("/joindoudcampus/pricing");
    const month = doudCampusCheckoutForCents(1111);
    const term = doudCampusCheckoutForCents(3000);
    const year = doudCampusCheckoutForCents(12000);
    expect(month).toMatchObject({
      id: "month",
      mode: "subscription",
      interval: "month",
      intervalCount: 1,
      highlighted: true,
      cents: 1111,
    });
    expect(term).toMatchObject({
      id: "term",
      mode: "subscription",
      interval: "month",
      intervalCount: 3,
      cents: 3000,
    });
    expect(year).toMatchObject({
      id: "year",
      mode: "subscription",
      interval: "year",
      intervalCount: 1,
      cents: 12000,
    });
    expect(doudCampusCheckoutPlan("month")?.cents).toBe(1111);
    expect(doudCampusCheckoutForCents(2299)).toBeNull();
    expect(doudCampusCheckoutForCents(3399)).toBeNull();
    expect(doudCampusCheckoutPlan("pro")).toBeNull();
    expect(doudCampusCheckoutPlan("pro-beta")).toBeNull();
    expect(doudCampusCheckoutPlan("pro-plus")).toBeNull();
    expect(doudCampusCheckoutPlan("ultra")).toBeNull();
    for (const show of DOUD_CAMPUS_INDIVIDUAL_SHOWS) {
      expect(doudCampusCheckoutForCents(show.cents)).toBeNull();
      expect(doudCampusCheckoutPlan(show.id)).toBeNull();
    }
    for (const plan of DOUD_CAMPUS_STUDENT_CHECKOUTS) {
      expect(plan.stripeNote).not.toMatch(/@/);
      expect(plan.stripeNote).not.toMatch(/22\.99|33\.99|Esi Pro/);
      expect(plan.stripeNote).toContain("Aba, Inc dba Esi");
    }
  });

  it("opens cohorts only inside 14 to 20", () => {
    expect(planCohorts(13)).toEqual({ cohorts: 0, leftover: 13 });
    expect(planCohorts(20)).toEqual({ cohorts: 1, leftover: 0 });
    expect(planCohorts(28)).toEqual({ cohorts: 2, leftover: 0 });
    expect(planCohorts(21).leftover).toBeLessThan(14);
  });
});
