import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  cohortFillLabel,
  cohortTimeKeys,
  packCohortSizes,
  parseCohortCreate,
  parseLearningNote,
  placementBlockers,
  placementMismatches,
  planCampusShuffle,
  townMixSummary,
  type CohortFit,
  type PlacementPerson,
  type ShuffleCohort,
  type ShufflePerson,
} from "@/lib/doud-campus/placement";

const bostonEvening: PlacementPerson = {
  townId: "boston",
  primaryKey: "tue_thu|h1800",
  timeKeys: ["tue_thu|h1800"],
};

function cohort(overrides: Partial<CohortFit> = {}): CohortFit {
  return {
    programMonth: 1,
    mix: "same_town",
    townId: "boston",
    dayPair: "tue_thu",
    timeOfDay: "h1800",
    status: "forming",
    placed: 0,
    ...overrides,
  };
}

describe("campus cohort placement", () => {
  it("matches a chosen hour, including an older Monday slot id", () => {
    expect(cohortTimeKeys("tue_thu", "h1800")).toEqual(["tue_thu|h1800"]);
    expect(cohortTimeKeys("mon_wed", "h0900")).toEqual(["mon_wed|h0900", "mw_0900"]);
    expect(placementMismatches(cohort(), bostonEvening)).toEqual([]);
    expect(
      placementMismatches(cohort({ dayPair: "mon_wed", timeOfDay: "h0900" }), {
        townId: "boston",
        primaryKey: "mw_0900",
        timeKeys: ["mw_0900", "mw_1800"],
      }),
    ).toEqual([]);
  });

  it("blocks a different city in month 1, a full room, and a locked cohort", () => {
    expect(
      placementMismatches(cohort(), { ...bostonEvening, townId: "new_york" }),
    ).toEqual(["Different city"]);
    expect(
      placementMismatches(cohort({ programMonth: 2, mix: "mixed_towns", townId: null }), {
        ...bostonEvening,
        townId: "new_york",
      }),
    ).toEqual([]);
    expect(placementBlockers(cohort({ placed: 20 }), bostonEvening)).toEqual(["Cohort is full"]);
    expect(placementBlockers(cohort({ status: "locked" }), bostonEvening)).toEqual(["Cohort is locked"]);
    expect(placementBlockers(cohort({ dayPair: "mon_wed" }), bostonEvening)[0]).toBe(
      "Meeting time does not match",
    );
  });

  it("describes fill the way a host would", () => {
    expect(cohortFillLabel(8)).toBe("8 of 14, 6 short");
    expect(cohortFillLabel(14)).toBe("14, ready to meet");
    expect(cohortFillLabel(20)).toBe("20, full");
    expect(townMixSummary(["boston", "boston", "new_york"])).toBe("Boston 2, New York 1");
  });

  it("rejects a month 1 cohort without a city and a note with no text", () => {
    expect(parseCohortCreate({ name: "A", programMonth: 1, dayPair: "tue_thu", timeOfDay: "h1800" }).ok).toBe(
      false,
    );
    const created = parseCohortCreate({
      name: "Boston evening",
      programMonth: 1,
      townId: "boston",
      dayPair: "tue_thu",
      timeOfDay: "h1800",
    });
    expect(created.ok).toBe(true);
    if (created.ok) expect(created.value.mix).toBe("same_town");
    expect(parseLearningNote({ signal: "note", body: "" }).ok).toBe(false);
    expect(parseLearningNote({ signal: "stuck", body: "" }).ok).toBe(true);
  });

  it("ships cohort, placement, and learning tables in one migration", () => {
    const sql = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), "../../supabase/migrations/20261001184500_doud_campus_cohorts.sql"),
      "utf8",
    );
    expect(sql).toContain("create table if not exists public.doud_campus_cohorts");
    expect(sql).toContain("create table if not exists public.doud_campus_placements");
    expect(sql).toContain("doud_campus_placements_one_per_month");
    expect(sql).toContain("create table if not exists public.doud_campus_learning_notes");
    expect(sql).toContain("doud_campus_placement_month");
    expect(sql).not.toContain("—");
  });

  it("packs a small room together and keeps larger rooms at 20 or under", () => {
    expect(packCohortSizes(3)).toEqual([3]);
    expect(packCohortSizes(20)).toEqual([20]);
    expect(packCohortSizes(28)).toEqual([14, 14]);
    expect(packCohortSizes(40)).toEqual([20, 20]);
  });

  it("shuffles month 1 by city and month 2 across cities", () => {
    const people: ShufflePerson[] = [
      { id: "a", name: "Ada", townId: "boston", primaryKey: "tue_thu|h1800", timeKeys: ["tue_thu|h1800"] },
      { id: "b", name: "Bea", townId: "boston", primaryKey: "tue_thu|h1800", timeKeys: ["tue_thu|h1800"] },
      { id: "c", name: "Cam", townId: "new_york", primaryKey: "tue_thu|h1800", timeKeys: ["tue_thu|h1800"] },
    ];
    const month1 = planCampusShuffle({ month: 1, people, cohorts: [] });
    expect(month1.create).toHaveLength(2);
    expect(month1.create.map((row) => row.townId).sort()).toEqual(["boston", "new_york"]);
    expect(month1.place).toHaveLength(3);

    const month2 = planCampusShuffle({ month: 2, people, cohorts: [] });
    expect(month2.create).toHaveLength(1);
    expect(month2.create[0]?.mix).toBe("mixed_towns");
    expect(month2.place.map((row) => row.cohortKey).every((key) => key === month2.place[0]?.cohortKey)).toBe(true);
  });

  it("leaves a locked cohort alone and spreads month 3 signals", () => {
    const people: ShufflePerson[] = [
      { id: "a", name: "Ada", townId: "boston", primaryKey: "tue_thu|h1800", timeKeys: ["tue_thu|h1800"], signal: "stuck" },
      { id: "b", name: "Bea", townId: "boston", primaryKey: "tue_thu|h1800", timeKeys: ["tue_thu|h1800"], signal: "stuck" },
      { id: "c", name: "Cam", townId: "new_york", primaryKey: "tue_thu|h1800", timeKeys: ["tue_thu|h1800"], signal: "making" },
      { id: "d", name: "Dee", townId: "new_york", primaryKey: "tue_thu|h1800", timeKeys: ["tue_thu|h1800"], signal: "making" },
    ];
    const locked: ShuffleCohort = {
      ...cohort({ programMonth: 3, mix: "learned", townId: null, status: "locked", placed: 1 }),
      id: "locked-room",
      memberIds: ["a"],
    };
    const openRooms = Array.from({ length: 21 }, (_, index) => {
      const id = `p${index}`;
      return {
        id,
        name: id,
        townId: index % 2 === 0 ? "boston" : "new_york",
        primaryKey: "mon_wed|h0900",
        timeKeys: ["mon_wed|h0900"],
        signal: index % 2 === 0 ? "quiet" : "showing_up",
      } satisfies ShufflePerson;
    });
    const shuffled = planCampusShuffle({
      month: 3,
      people: [...people, ...openRooms],
      cohorts: [locked],
    });
    expect(shuffled.place.some((row) => row.signupId === "a")).toBe(false);
    expect(shuffled.unplace.some((row) => row.signupId === "a")).toBe(false);
    const evening = shuffled.place.filter((row) => ["b", "c", "d"].includes(row.signupId));
    expect(new Set(evening.map((row) => row.cohortKey)).size).toBe(1);
  });
});
