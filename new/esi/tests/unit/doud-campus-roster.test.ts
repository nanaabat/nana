import { describe, expect, it } from "vitest";
import type { DoudCampusSignupRow } from "@/lib/db/doud-campus-signups";
import { groupCampusRoster, toCampusRosterPerson } from "@/lib/doud-campus/roster";

function signup(overrides: Partial<DoudCampusSignupRow>): DoudCampusSignupRow {
  return {
    id: "id",
    email: "ada@mit.edu",
    name: "Ada",
    phone: "6175550100",
    level: "undergraduate",
    schoolId: "mit",
    major: "Architecture",
    timeRanks: [],
    dayPair: "tue_thu",
    timeOfDay: "h1800",
    cadSoftwares: ["rhino"],
    aiTools: ["claude"],
    versioningTools: [],
    toolsOther: "",
    instagram: "ada",
    xHandle: "",
    tiktok: "",
    userId: null,
    googleEmail: null,
    firstMonthWaivedAt: null,
    createdAt: "2026-10-01T15:00:00.000Z",
    ...overrides,
  };
}

describe("campus signup roster", () => {
  it("groups people by town and school, then by the meeting time they picked", () => {
    const people = [
      toCampusRosterPerson(signup({ id: "1", name: "Ada", schoolId: "mit" })),
      toCampusRosterPerson(
        signup({
          id: "2",
          name: "Bea",
          email: "bea@mit.edu",
          schoolId: "mit",
          dayPair: "mon_wed",
          timeOfDay: "h0900",
        }),
      ),
      toCampusRosterPerson(
        signup({
          id: "3",
          name: "Cam",
          email: "cam@pratt.edu",
          schoolId: "pratt",
          level: "graduate",
          major: "Architecture",
        }),
      ),
    ];

    const view = groupCampusRoster(people);
    expect(view.towns.map((town) => town.label)).toEqual(["Boston", "New York"]);
    expect(view.towns[0]?.schools.map((school) => school.schoolName)).toEqual(["MIT"]);
    expect(view.towns[0]?.schools[0]?.clusters.map((cluster) => cluster.label)).toEqual([
      "Monday and Wednesday, Morning, 9-10",
      "Tuesday and Thursday, Evening, 6-7",
    ]);
    expect(view.towns[1]?.schools[0]?.schoolName).toBe("Pratt");
    expect(people[0]?.tools).toContain("CAD: Rhino");
    expect(people[0]?.handles).toEqual(["Instagram @ada"]);
    expect(people[2]?.levelLabel).toBe("Graduate");
  });

  it("keeps extra ranked hours and can filter to one of them", () => {
    const person = toCampusRosterPerson(
      signup({
        timeRanks: ["mw_1800", "mw_0900"],
        dayPair: "mon_wed",
        timeOfDay: "h1800",
      }),
    );
    expect(person.primaryLabel).toBe("Monday and Wednesday, 6:00-7:00pm ET");
    expect(person.rankLabels).toEqual(["2. Monday and Wednesday, 9:00-10:00am ET"]);

    const other = toCampusRosterPerson(
      signup({ id: "2", email: "bea@nyu.edu", name: "Bea", schoolId: "nyu", timeOfDay: "h0900" }),
    );
    const view = groupCampusRoster([person, other], "mw_0900");
    expect(view.matched).toBe(1);
    expect(view.towns[0]?.schools[0]?.schoolName).toBe("MIT");
  });
});
