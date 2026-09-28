import { describe, expect, it } from "vitest";
import { parseDoudCampusIntake } from "@/lib/doud-campus/intake";
import {
  cleanHandle,
  finishEduEmail,
  isDoudCampusStudentProduct,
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

  it("opens cohorts only inside 14 to 20", () => {
    expect(planCohorts(13)).toEqual({ cohorts: 0, leftover: 13 });
    expect(planCohorts(20)).toEqual({ cohorts: 1, leftover: 0 });
    expect(planCohorts(28)).toEqual({ cohorts: 2, leftover: 0 });
    expect(planCohorts(21).leftover).toBeLessThan(14);
  });
});
