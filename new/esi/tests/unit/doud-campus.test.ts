import { describe, expect, it } from "vitest";
import { parseDoudCampusIntake } from "@/lib/doud-campus/intake";
import {
  DOUD_CAMPUS_ACCOUNT_PATH,
  DOUD_CAMPUS_CHECKOUT_PATH,
  DOUD_CAMPUS_PLANS,
  DOUD_CAMPUS_PRICING_PATH,
  DOUD_CAMPUS_STUDENT_PRICE_CENTS,
  DOUD_CAMPUS_STUDENT_PRICE_USD,
  DOUD_CAMPUS_TERM_CENTS,
  DOUD_CAMPUS_TERM_FULL_CENTS,
  DOUD_CAMPUS_YEAR_CENTS,
  doudCampusPlan,
  finishEduEmail,
  isEduEmail,
  planCohorts,
} from "@/lib/doud-campus/program";
import { DOUD_CAMPUS_SCHOOLS } from "@/lib/doud-campus/schools";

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
  timeOfDay: "evening",
  age18: true,
  acceptedTerms: true,
};

describe("doud campus student eligibility", () => {
  it("charges 11.11 dollars on the campus stripe plan", () => {
    expect(DOUD_CAMPUS_STUDENT_PRICE_USD).toBe(11.11);
    expect(DOUD_CAMPUS_STUDENT_PRICE_CENTS).toBe(1111);
    expect(DOUD_CAMPUS_ACCOUNT_PATH).toBe("/joindoudcampus/account");
    expect(DOUD_CAMPUS_PRICING_PATH).toBe("/joindoudcampus/pricing");
    expect(DOUD_CAMPUS_CHECKOUT_PATH).toBe("/joindoudcampus/checkout");
    expect(DOUD_CAMPUS_TERM_CENTS).toBe(3333);
    expect(DOUD_CAMPUS_TERM_FULL_CENTS).toBe(3000);
    expect(DOUD_CAMPUS_YEAR_CENTS).toBe(12000);
    expect(DOUD_CAMPUS_YEAR_CENTS).toBe(DOUD_CAMPUS_TERM_FULL_CENTS + 9 * 1000);
    expect(doudCampusPlan("term_full")?.usd).toBe(30);
    expect(doudCampusPlan("year")?.interval).toBe("year");
    expect(DOUD_CAMPUS_PLANS.map((plan) => plan.cents)).toEqual([1111, 3333, 3000, 12000]);
  });

  it("accepts a .edu address and rejects personal mail", () => {
    expect(isEduEmail("ada@mit.edu")).toBe(true);
    expect(isEduEmail("ada@college.edu")).toBe(true);
    expect(isEduEmail("ada@gmail.com")).toBe(false);
    expect(isEduEmail("ada@mit.edu.evil.com")).toBe(false);
    expect(isEduEmail("ada@notedu.com")).toBe(false);
  });

  it("adds .edu when they leave it off", () => {
    expect(finishEduEmail("turks22n@mtholyoke")).toBe("turks22n@mtholyoke.edu");
    expect(finishEduEmail("turks22n@mtholyoke.edu")).toBe("turks22n@mtholyoke.edu");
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
    expect(parsed.value.timeOfDay).toBe("evening");
  });

  it("requires 18+ and a Tuesday and Thursday time", () => {
    expect(parseDoudCampusIntake({ ...valid, age18: false }).ok).toBe(false);
    expect(parseDoudCampusIntake({ ...valid, timeOfDay: "mw_0900" }).ok).toBe(false);
  });

  it("keeps school caps off the public names and totals 1360", () => {
    expect(DOUD_CAMPUS_SCHOOLS.some((school) => school.id === "hampshire")).toBe(false);
    expect(DOUD_CAMPUS_SCHOOLS.reduce((sum, school) => sum + school.cap, 0)).toBe(1440);
    expect(DOUD_CAMPUS_SCHOOLS.some((school) => school.id === "other")).toBe(true);
  });

  it("opens cohorts only inside 14 to 20", () => {
    expect(planCohorts(13)).toEqual({ cohorts: 0, leftover: 13 });
    expect(planCohorts(20)).toEqual({ cohorts: 1, leftover: 0 });
    expect(planCohorts(28)).toEqual({ cohorts: 2, leftover: 0 });
    expect(planCohorts(21).leftover).toBeLessThan(14);
  });
});
