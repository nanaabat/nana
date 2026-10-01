import {
  DOUD_CAMPUS_COHORT_MAX,
  DOUD_CAMPUS_COHORT_MIN,
  isDoudCampusDayPair,
  isDoudCampusTime,
  labelForDayPair,
  labelForTime,
} from "@/lib/doud-campus/program";
import { DOUD_CAMPUS_TOWNS, townLabel, type DoudCampusTownId } from "@/lib/doud-campus/schools";

export const CAMPUS_COHORT_MONTHS = [
  { month: 1 as const, mix: "same_town" as const, label: "Month 1, same city" },
  { month: 2 as const, mix: "mixed_towns" as const, label: "Month 2, mixed cities" },
  { month: 3 as const, mix: "learned" as const, label: "Month 3, from what you learned" },
];

export type CampusProgramMonth = (typeof CAMPUS_COHORT_MONTHS)[number]["month"];
export type CampusCohortMix = (typeof CAMPUS_COHORT_MONTHS)[number]["mix"];

export const CAMPUS_LEARNING_SIGNALS = [
  { id: "showing_up", label: "Showing up" },
  { id: "making", label: "Making" },
  { id: "stuck", label: "Stuck" },
  { id: "quiet", label: "Quiet" },
  { id: "note", label: "Note" },
] as const;

export type CampusLearningSignal = (typeof CAMPUS_LEARNING_SIGNALS)[number]["id"];

const SIGNAL_IDS = new Set<string>(CAMPUS_LEARNING_SIGNALS.map((item) => item.id));
const TOWN_IDS = new Set<string>(DOUD_CAMPUS_TOWNS.map((town) => town.id));

export type PlacementPerson = {
  townId: string;
  primaryKey: string;
  timeKeys: string[];
};

export type CohortFit = {
  programMonth: CampusProgramMonth;
  mix: CampusCohortMix;
  townId: string | null;
  dayPair: string;
  timeOfDay: string;
  status: "forming" | "locked";
  placed: number;
};

export function mixForMonth(month: CampusProgramMonth): CampusCohortMix {
  return CAMPUS_COHORT_MONTHS.find((item) => item.month === month)?.mix ?? "learned";
}

export function monthLabel(month: number): string {
  return CAMPUS_COHORT_MONTHS.find((item) => item.month === month)?.label ?? `Month ${month}`;
}

/** Keys a signup can match: day|hour, plus the older Monday slot id when it exists. */
export function cohortTimeKeys(dayPair: string, timeOfDay: string): string[] {
  const keys = [`${dayPair}|${timeOfDay}`];
  if (dayPair === "mon_wed" && /^h\d{4}$/.test(timeOfDay)) keys.push(`mw_${timeOfDay.slice(1)}`);
  return keys;
}

export function cohortTimeLabel(dayPair: string, timeOfDay: string): string {
  return `${labelForDayPair(dayPair)}, ${labelForTime(timeOfDay)}`;
}

export function personMatchesCohortTime(
  person: PlacementPerson,
  dayPair: string,
  timeOfDay: string,
): boolean {
  const keys = new Set(cohortTimeKeys(dayPair, timeOfDay));
  if (keys.has(person.primaryKey)) return true;
  return person.timeKeys.some((key) => keys.has(key));
}

export type CohortReadiness = "short" | "ready" | "full";

export function cohortReadiness(count: number): CohortReadiness {
  if (count >= DOUD_CAMPUS_COHORT_MAX) return "full";
  if (count >= DOUD_CAMPUS_COHORT_MIN) return "ready";
  return "short";
}

export function cohortFillLabel(count: number): string {
  if (count >= DOUD_CAMPUS_COHORT_MAX) return `${count}, full`;
  if (count >= DOUD_CAMPUS_COHORT_MIN) return `${count}, ready to meet`;
  const need = DOUD_CAMPUS_COHORT_MIN - Math.max(0, count);
  return `${count} of ${DOUD_CAMPUS_COHORT_MIN}, ${need} short`;
}

export function townMixSummary(townIds: string[]): string {
  const counts = new Map<string, number>();
  for (const id of townIds) {
    const label = townLabel((TOWN_IDS.has(id) ? id : "other") as DoudCampusTownId);
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([label, count]) => `${label} ${count}`)
    .join(", ");
}

/** Time and city only. Capacity and lock are separate so a full cohort can still be inspected. */
export function placementMismatches(cohort: CohortFit, person: PlacementPerson): string[] {
  const reasons: string[] = [];
  if (!personMatchesCohortTime(person, cohort.dayPair, cohort.timeOfDay)) {
    reasons.push("Meeting time does not match");
  }
  if (cohort.mix === "same_town" && cohort.townId && person.townId !== cohort.townId) {
    reasons.push("Different city");
  }
  return reasons;
}

export function placementBlockers(cohort: CohortFit, person: PlacementPerson): string[] {
  const reasons = placementMismatches(cohort, person);
  if (cohort.status === "locked") reasons.push("Cohort is locked");
  if (cohort.placed >= DOUD_CAMPUS_COHORT_MAX) reasons.push("Cohort is full");
  return reasons;
}

export function parseCohortCreate(raw: {
  name?: unknown;
  programMonth?: unknown;
  townId?: unknown;
  dayPair?: unknown;
  timeOfDay?: unknown;
}):
  | {
      ok: true;
      value: {
        name: string;
        programMonth: CampusProgramMonth;
        mix: CampusCohortMix;
        townId: DoudCampusTownId | null;
        dayPair: "mon_wed" | "tue_thu";
        timeOfDay: string;
      };
    }
  | { ok: false; message: string } {
  const name = String(raw.name ?? "").trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 80) {
    return { ok: false, message: "Cohort name must be 2 to 80 characters" };
  }
  const month = Number(raw.programMonth);
  if (month !== 1 && month !== 2 && month !== 3) {
    return { ok: false, message: "Choose month 1, 2, or 3" };
  }
  const dayPair = String(raw.dayPair ?? "");
  if (!isDoudCampusDayPair(dayPair)) return { ok: false, message: "Choose meeting days" };
  const timeOfDay = String(raw.timeOfDay ?? "");
  if (!isDoudCampusTime(timeOfDay)) return { ok: false, message: "Choose a meeting hour" };
  const mix = mixForMonth(month);
  let townId: DoudCampusTownId | null = null;
  if (mix === "same_town") {
    const town = String(raw.townId ?? "");
    if (!TOWN_IDS.has(town)) return { ok: false, message: "Month 1 needs a city" };
    townId = town as DoudCampusTownId;
  }
  return {
    ok: true,
    value: { name, programMonth: month, mix, townId, dayPair, timeOfDay },
  };
}

export function parseLearningNote(raw: { signal?: unknown; body?: unknown }):
  | { ok: true; value: { signal: CampusLearningSignal; body: string } }
  | { ok: false; message: string } {
  const signal = String(raw.signal ?? "");
  if (!SIGNAL_IDS.has(signal)) return { ok: false, message: "Choose a signal" };
  const body = String(raw.body ?? "").trim().slice(0, 500);
  if (signal === "note" && body.length < 2) {
    return { ok: false, message: "Write a short note" };
  }
  return { ok: true, value: { signal: signal as CampusLearningSignal, body } };
}

export function signalLabel(id: string): string {
  return CAMPUS_LEARNING_SIGNALS.find((item) => item.id === id)?.label ?? id;
}

/** One cohort when 20 or fewer. Larger pools stay at or under 20, with a short last room if needed. */
export function packCohortSizes(count: number): number[] {
  if (count <= 0) return [];
  if (count <= DOUD_CAMPUS_COHORT_MAX) return [count];
  const sizes: number[] = [];
  let left = count;
  while (left > DOUD_CAMPUS_COHORT_MAX) {
    const tail = left - DOUD_CAMPUS_COHORT_MAX;
    if (tail >= DOUD_CAMPUS_COHORT_MIN) {
      sizes.push(DOUD_CAMPUS_COHORT_MAX);
      left = tail;
      continue;
    }
    const head = left - DOUD_CAMPUS_COHORT_MIN;
    if (head >= DOUD_CAMPUS_COHORT_MIN && head <= DOUD_CAMPUS_COHORT_MAX) {
      sizes.push(head, DOUD_CAMPUS_COHORT_MIN);
      return sizes;
    }
    sizes.push(DOUD_CAMPUS_COHORT_MAX);
    left = tail;
  }
  if (left > 0) sizes.push(left);
  return sizes;
}

export function slotFromPerson(person: PlacementPerson): { dayPair: "mon_wed" | "tue_thu"; timeOfDay: string } | null {
  const [day, time] = person.primaryKey.split("|");
  if (day && time && isDoudCampusDayPair(day) && isDoudCampusTime(time)) {
    return { dayPair: day, timeOfDay: time };
  }
  if (person.primaryKey.startsWith("mw_")) {
    const hour = `h${person.primaryKey.slice(3)}`;
    if (isDoudCampusTime(hour)) return { dayPair: "mon_wed", timeOfDay: hour };
  }
  return null;
}

export type ShufflePerson = PlacementPerson & {
  id: string;
  name: string;
  signal?: string | null;
};

export type ShuffleCohort = CohortFit & {
  id: string;
  memberIds: string[];
};

export type ShuffleNewCohort = {
  key: string;
  name: string;
  programMonth: CampusProgramMonth;
  mix: CampusCohortMix;
  townId: DoudCampusTownId | null;
  dayPair: "mon_wed" | "tue_thu";
  timeOfDay: string;
};

export type ShufflePlan = {
  create: ShuffleNewCohort[];
  place: { signupId: string; cohortKey: string }[];
  unplace: { signupId: string; cohortId: string }[];
};

function spread(people: ShufflePerson[], sizes: number[], keyOf: (person: ShufflePerson) => string): ShufflePerson[][] {
  const groups = new Map<string, ShufflePerson[]>();
  for (const person of [...people].sort((a, b) => a.name.localeCompare(b.name))) {
    const key = keyOf(person);
    const list = groups.get(key) ?? [];
    list.push(person);
    groups.set(key, list);
  }
  const keys = [...groups.keys()].sort();
  const out = sizes.map(() => [] as ShufflePerson[]);
  let cursor = 0;
  for (let index = 0; index < sizes.length; index += 1) {
    while (out[index]!.length < sizes[index]!) {
      let took = false;
      for (let step = 0; step < keys.length; step += 1) {
        const key = keys[(cursor + step) % keys.length]!;
        const queue = groups.get(key) ?? [];
        const next = queue.shift();
        if (!next) continue;
        out[index]!.push(next);
        cursor = (keys.indexOf(key) + 1) % keys.length;
        took = true;
        break;
      }
      if (!took) break;
    }
  }
  return out;
}

/**
 * Place everyone who is not in a locked cohort.
 * Month 1 keeps a city together. Month 2 mixes cities. Month 3 spreads the signals you saved.
 * People whose meeting time cannot be read stay where they are.
 */
export function planCampusShuffle(input: {
  month: CampusProgramMonth;
  people: ShufflePerson[];
  cohorts: ShuffleCohort[];
}): ShufflePlan {
  const monthCohorts = input.cohorts.filter((cohort) => cohort.programMonth === input.month);
  const locked = new Set(
    monthCohorts.filter((cohort) => cohort.status === "locked").flatMap((cohort) => cohort.memberIds),
  );
  const pool = input.people.filter((person) => !locked.has(person.id) && slotFromPerson(person));
  const poolIds = new Set(pool.map((person) => person.id));
  const unplace: ShufflePlan["unplace"] = [];
  for (const cohort of monthCohorts) {
    if (cohort.status === "locked") continue;
    for (const signupId of cohort.memberIds) {
      if (poolIds.has(signupId)) unplace.push({ signupId, cohortId: cohort.id });
    }
  }

  type Bucket = {
    townId: string | null;
    dayPair: "mon_wed" | "tue_thu";
    timeOfDay: string;
    people: ShufflePerson[];
  };
  const buckets = new Map<string, Bucket>();
  for (const person of pool) {
    const slot = slotFromPerson(person)!;
    const townId = input.month === 1 ? person.townId : null;
    const key = `${townId ?? "any"}|${slot.dayPair}|${slot.timeOfDay}`;
    const bucket = buckets.get(key) ?? { townId, dayPair: slot.dayPair, timeOfDay: slot.timeOfDay, people: [] };
    bucket.people.push(person);
    buckets.set(key, bucket);
  }

  const create: ShuffleNewCohort[] = [];
  const place: ShufflePlan["place"] = [];
  const mix = mixForMonth(input.month);
  for (const bucket of buckets.values()) {
    const sizes = packCohortSizes(bucket.people.length);
    const rooms =
      input.month === 1
        ? sizes.map((size) => bucket.people.splice(0, size))
        : spread(bucket.people, sizes, (person) =>
            input.month === 3 ? person.signal || "unset" : person.townId,
          );
    const open = monthCohorts
      .filter(
        (cohort) =>
          cohort.status !== "locked" &&
          cohort.dayPair === bucket.dayPair &&
          cohort.timeOfDay === bucket.timeOfDay &&
          (input.month !== 1 || cohort.townId === bucket.townId),
      )
      .sort((a, b) => a.dayPair.localeCompare(b.dayPair));
    rooms.forEach((room, index) => {
      const existing = open[index];
      const cohortKey = existing?.id ?? `new:${input.month}:${bucket.townId ?? "any"}:${bucket.dayPair}:${bucket.timeOfDay}:${index}`;
      if (!existing) {
        const where =
          input.month === 1
            ? townLabel((bucket.townId ?? "other") as DoudCampusTownId)
            : input.month === 2
              ? "Mixed"
              : "Learned";
        const name = `${where} ${cohortTimeLabel(bucket.dayPair, bucket.timeOfDay)} ${index + 1}`.slice(0, 80);
        create.push({
          key: cohortKey,
          name,
          programMonth: input.month,
          mix,
          townId: input.month === 1 ? ((bucket.townId as DoudCampusTownId | null) ?? null) : null,
          dayPair: bucket.dayPair,
          timeOfDay: bucket.timeOfDay,
        });
      }
      for (const person of room) place.push({ signupId: person.id, cohortKey });
    });
  }

  return { create, place, unplace };
}
