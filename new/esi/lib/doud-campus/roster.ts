import type { DoudCampusSignupRow } from "@/lib/db/doud-campus-signups";
import { BETA_CAD_SOFTWARES, BETA_VERSIONING_TOOLS } from "@/lib/beta/design-tools";
import {
  DOUD_CAMPUS_AI_TOOLS,
  DOUD_CAMPUS_FIRST_MONTH_FREE,
  labelForDayPair,
  labelForLevel,
  labelForSlot,
  labelForTime,
} from "@/lib/doud-campus/program";
import {
  DOUD_CAMPUS_SCHOOLS,
  DOUD_CAMPUS_TOWNS,
  schoolById,
  townLabel,
  type DoudCampusTownId,
} from "@/lib/doud-campus/schools";

export type CampusRosterPerson = {
  id: string;
  name: string;
  email: string;
  googleEmail: string | null;
  phone: string;
  schoolId: string;
  schoolName: string;
  townId: DoudCampusTownId;
  townLabel: string;
  levelLabel: string;
  major: string;
  /** Meeting time they will be grouped by. First ranked hour, or the single day and hour they picked. */
  primaryKey: string;
  primaryLabel: string;
  /** Extra ranked hours, in the order they chose. */
  rankLabels: string[];
  /** Every time this person can be filtered by. */
  timeKeys: string[];
  tools: string[];
  handles: string[];
  signedIn: boolean;
  /** What they pay in month one. */
  firstMonth: string;
  signedUp: string;
};

export type CampusRosterCluster = {
  key: string;
  label: string;
  people: CampusRosterPerson[];
};

export type CampusRosterSchoolGroup = {
  schoolId: string;
  schoolName: string;
  townId: DoudCampusTownId;
  townLabel: string;
  count: number;
  clusters: CampusRosterCluster[];
};

export type CampusRosterTown = {
  id: DoudCampusTownId;
  label: string;
  count: number;
  schools: CampusRosterSchoolGroup[];
};

export type CampusTimeOption = {
  key: string;
  label: string;
  count: number;
};

const SCHOOL_ORDER = new Map(DOUD_CAMPUS_SCHOOLS.map((school, index) => [school.id, index]));
const TOWN_ORDER = new Map(DOUD_CAMPUS_TOWNS.map((town, index) => [town.id, index]));

function catalogLabels(
  ids: string[],
  catalog: readonly { id: string; label: string }[],
): string[] {
  return ids.map((id) => catalog.find((item) => item.id === id)?.label ?? id).filter(Boolean);
}

function meetingChoice(row: DoudCampusSignupRow): {
  primaryKey: string;
  primaryLabel: string;
  rankLabels: string[];
  timeKeys: string[];
} {
  if (row.timeRanks.length) {
    const labels = row.timeRanks.map((id) => labelForSlot(id));
    return {
      primaryKey: row.timeRanks[0]!,
      primaryLabel: labels[0]!,
      rankLabels: labels.slice(1).map((label, index) => `${index + 2}. ${label}`),
      timeKeys: [...row.timeRanks],
    };
  }
  const key = `${row.dayPair}|${row.timeOfDay}`;
  return {
    primaryKey: key,
    primaryLabel: `${labelForDayPair(row.dayPair)}, ${labelForTime(row.timeOfDay)}`,
    rankLabels: [],
    timeKeys: [key],
  };
}

export function toCampusRosterPerson(row: DoudCampusSignupRow): CampusRosterPerson {
  const school = schoolById(row.schoolId);
  const townId = school?.town ?? "other";
  const meeting = meetingChoice(row);
  const tools: string[] = [];
  const cad = catalogLabels(row.cadSoftwares, BETA_CAD_SOFTWARES);
  const ai = catalogLabels(row.aiTools, DOUD_CAMPUS_AI_TOOLS);
  const files = catalogLabels(row.versioningTools, BETA_VERSIONING_TOOLS);
  if (cad.length) tools.push(`CAD: ${cad.join(", ")}`);
  if (ai.length) tools.push(`AI: ${ai.join(", ")}`);
  if (files.length) tools.push(`Files: ${files.join(", ")}`);
  if (row.toolsOther.trim()) tools.push(`Other: ${row.toolsOther.trim()}`);

  const handles: string[] = [];
  if (row.instagram) handles.push(`Instagram @${row.instagram}`);
  if (row.xHandle) handles.push(`X @${row.xHandle}`);
  if (row.tiktok) handles.push(`TikTok @${row.tiktok}`);

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    googleEmail: row.googleEmail,
    phone: row.phone,
    schoolId: row.schoolId,
    schoolName: school?.name ?? row.schoolId,
    townId,
    townLabel: townLabel(townId),
    levelLabel: labelForLevel(row.level),
    major: row.major,
    primaryKey: meeting.primaryKey,
    primaryLabel: meeting.primaryLabel,
    rankLabels: meeting.rankLabels,
    timeKeys: meeting.timeKeys,
    tools,
    handles,
    signedIn: Boolean(row.userId),
    firstMonth:
      row.firstMonthWaivedAt || DOUD_CAMPUS_FIRST_MONTH_FREE
        ? "First month free"
        : "First month not waived",
    signedUp: row.createdAt,
  };
}

function byName(a: CampusRosterPerson, b: CampusRosterPerson): number {
  return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
}

/** Schools that have signups, then the meeting time each person picked. */
export function groupCampusRoster(
  people: CampusRosterPerson[],
  timeKey?: string | null,
): { towns: CampusRosterTown[]; times: CampusTimeOption[]; matched: number } {
  const times = new Map<string, CampusTimeOption>();
  for (const person of people) {
    for (const key of person.timeKeys) {
      const label = key === person.primaryKey ? person.primaryLabel : labelForSlot(key);
      const current = times.get(key) ?? { key, label, count: 0 };
      current.count += 1;
      times.set(key, current);
    }
  }

  const filtered = timeKey ? people.filter((person) => person.timeKeys.includes(timeKey)) : people;
  const schools = new Map<string, CampusRosterPerson[]>();
  for (const person of filtered) {
    const list = schools.get(person.schoolId) ?? [];
    list.push(person);
    schools.set(person.schoolId, list);
  }

  const schoolGroups: CampusRosterSchoolGroup[] = [...schools.entries()].map(([schoolId, members]) => {
    const clusters = new Map<string, CampusRosterCluster>();
    for (const person of members) {
      const cluster = clusters.get(person.primaryKey) ?? {
        key: person.primaryKey,
        label: person.primaryLabel,
        people: [],
      };
      cluster.people.push(person);
      clusters.set(person.primaryKey, cluster);
    }
    const first = members[0]!;
    return {
      schoolId,
      schoolName: first.schoolName,
      townId: first.townId,
      townLabel: first.townLabel,
      count: members.length,
      clusters: [...clusters.values()]
        .map((cluster) => ({ ...cluster, people: [...cluster.people].sort(byName) }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    };
  });

  schoolGroups.sort((a, b) => {
    const town = (TOWN_ORDER.get(a.townId) ?? 99) - (TOWN_ORDER.get(b.townId) ?? 99);
    if (town !== 0) return town;
    return (SCHOOL_ORDER.get(a.schoolId) ?? 999) - (SCHOOL_ORDER.get(b.schoolId) ?? 999);
  });

  const towns: CampusRosterTown[] = [];
  for (const school of schoolGroups) {
    const last = towns[towns.length - 1];
    if (!last || last.id !== school.townId) {
      towns.push({ id: school.townId, label: school.townLabel, count: 0, schools: [] });
    }
    const town = towns[towns.length - 1]!;
    town.schools.push(school);
    town.count += school.count;
  }

  return {
    towns,
    times: [...times.values()].sort((a, b) => a.label.localeCompare(b.label)),
    matched: filtered.length,
  };
}
