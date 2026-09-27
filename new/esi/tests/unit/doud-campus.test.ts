import { describe, expect, it } from "vitest";
import { parseDoudCampusIntake } from "@/lib/doud-campus/intake";
import { isEduEmail, planCohorts } from "@/lib/doud-campus/program";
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
  dayPair: "tue_thu",
  timeOfDay: "evening",
  acceptedTerms: true,
};

describe("doud campus student eligibility", () => {
  it("accepts a .edu address and rejects personal mail", () => {
    expect(isEduEmail("ada@mit.edu")).toBe(true);
    expect(isEduEmail("ada@college.edu")).toBe(true);
    expect(isEduEmail("ada@gmail.com")).toBe(false);
    expect(isEduEmail("ada@mit.edu.evil.com")).toBe(false);
    expect(isEduEmail("ada@notedu.com")).toBe(false);
  });

  it("rejects a non-.edu join", () => {
    const parsed = parseDoudCampusIntake({ ...valid, email: "ada@gmail.com" });
    expect(parsed.ok).toBe(false);
  });

  it("accepts a complete .edu join", () => {
    const parsed = parseDoudCampusIntake(valid);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.value.email).toBe("ada@mit.edu");
  });

  it("keeps school caps off the public names and totals 1360", () => {
    expect(DOUD_CAMPUS_SCHOOLS.some((school) => school.id === "hampshire")).toBe(false);
    expect(DOUD_CAMPUS_SCHOOLS.reduce((sum, school) => sum + school.cap, 0)).toBe(1360);
  });

  it("opens cohorts only inside 14 to 20", () => {
    expect(planCohorts(13)).toEqual({ cohorts: 0, leftover: 13 });
    expect(planCohorts(20)).toEqual({ cohorts: 1, leftover: 0 });
    expect(planCohorts(28)).toEqual({ cohorts: 2, leftover: 0 });
    expect(planCohorts(21).leftover).toBeLessThan(14);
  });
});
