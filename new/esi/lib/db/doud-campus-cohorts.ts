import { ChatMessageValidationError } from "@/lib/chat/message-security";
import {
  addDoudCampusGroupMember,
  createDoudCampusGroup,
  removeDoudCampusGroupMember,
} from "@/lib/db/douds-lounge";
import { listDoudCampusSignups, type DoudCampusSignupRow } from "@/lib/db/doud-campus-signups";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  cohortFillLabel,
  cohortReadiness,
  cohortTimeKeys,
  cohortTimeLabel,
  placementBlockers,
  planCampusShuffle,
  townMixSummary,
  type CampusCohortMix,
  type CampusLearningSignal,
  type CampusProgramMonth,
  type CohortFit,
} from "@/lib/doud-campus/placement";
import { toCampusRosterPerson } from "@/lib/doud-campus/roster";
import { townLabel, type DoudCampusTownId } from "@/lib/doud-campus/schools";

export const DOUD_CAMPUS_COHORT_MIGRATION =
  "Cohort tables are missing. Apply migration 20261001184500_doud_campus_cohorts.sql.";

export type CampusCohortMember = {
  signupId: string;
  email: string;
  name: string;
  schoolName: string;
  townId: string;
};

export type CampusCohortRecord = CohortFit & {
  id: string;
  name: string;
  townLabel: string;
  timeLabel: string;
  timeKeys: string[];
  loungeGroupId: string | null;
  fillLabel: string;
  readiness: ReturnType<typeof cohortReadiness>;
  members: CampusCohortMember[];
  townSummary: string;
};

export type CampusLearningNoteRecord = {
  signupId: string;
  cohortId: string | null;
  signal: CampusLearningSignal;
  body: string;
  createdAt: string;
};

type CohortRow = {
  id: string;
  name: string;
  program_month: number;
  mix: string;
  town_id: string | null;
  day_pair: string;
  time_of_day: string;
  lounge_group_id: string | null;
  status: string;
};

type PlacementRow = {
  cohort_id: string;
  signup_id: string;
  program_month: number;
};

type NoteRow = {
  signup_id: string;
  cohort_id: string | null;
  signal: string;
  body: string | null;
  created_at: string;
};

function missingTable(message: string): boolean {
  return /doud_campus_cohorts|doud_campus_placements|doud_campus_learning_notes|relation|does not exist|could not find the table/i.test(
    message,
  );
}

function asMix(value: string): CampusCohortMix {
  if (value === "same_town" || value === "mixed_towns" || value === "learned") return value;
  return "learned";
}

function asMonth(value: number): CampusProgramMonth {
  if (value === 1 || value === 2 || value === 3) return value;
  return 1;
}

export async function listCampusCohortDesk(): Promise<
  | { missing: true; cohorts: CampusCohortRecord[]; notes: CampusLearningNoteRecord[] }
  | { missing: false; cohorts: CampusCohortRecord[]; notes: CampusLearningNoteRecord[] }
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { missing: false, cohorts: [], notes: [] };
  const [cohortsRes, placementsRes, notesRes, signups] = await Promise.all([
    admin.from("doud_campus_cohorts").select("*").order("created_at", { ascending: true }),
    admin.from("doud_campus_placements").select("cohort_id, signup_id, program_month"),
    admin
      .from("doud_campus_learning_notes")
      .select("signup_id, cohort_id, signal, body, created_at")
      .order("created_at", { ascending: false })
      .limit(3000),
    listDoudCampusSignups(),
  ]);
  const firstError = cohortsRes.error || placementsRes.error || notesRes.error;
  if (firstError) {
    if (missingTable(firstError.message)) return { missing: true, cohorts: [], notes: [] };
    throw new Error(firstError.message);
  }

  const people = new Map(signups.map((row) => [row.id, row]));
  const placements = (placementsRes.data ?? []) as PlacementRow[];
  const cohorts = ((cohortsRes.data ?? []) as CohortRow[]).map((row) => {
    const members = placements
      .filter((placement) => placement.cohort_id === row.id)
      .map((placement) => memberFrom(people.get(placement.signup_id), placement.signup_id))
      .filter((member): member is CampusCohortMember => Boolean(member));
    const townId = (row.town_id as DoudCampusTownId | null) ?? null;
    const record: CampusCohortRecord = {
      id: row.id,
      name: row.name,
      programMonth: asMonth(row.program_month),
      mix: asMix(row.mix),
      townId,
      townLabel: townId ? townLabel(townId) : "Any city",
      dayPair: row.day_pair,
      timeOfDay: row.time_of_day,
      timeLabel: cohortTimeLabel(row.day_pair, row.time_of_day),
      timeKeys: cohortTimeKeys(row.day_pair, row.time_of_day),
      loungeGroupId: row.lounge_group_id,
      status: row.status === "locked" ? "locked" : "forming",
      placed: members.length,
      fillLabel: cohortFillLabel(members.length),
      readiness: cohortReadiness(members.length),
      members,
      townSummary: townMixSummary(members.map((member) => member.townId)),
    };
    return record;
  });

  const seen = new Set<string>();
  const notes: CampusLearningNoteRecord[] = [];
  for (const row of (notesRes.data ?? []) as NoteRow[]) {
    if (seen.has(row.signup_id)) continue;
    seen.add(row.signup_id);
    const signal = row.signal;
    if (
      signal !== "showing_up" &&
      signal !== "making" &&
      signal !== "stuck" &&
      signal !== "quiet" &&
      signal !== "note"
    ) {
      continue;
    }
    notes.push({
      signupId: row.signup_id,
      cohortId: row.cohort_id,
      signal,
      body: row.body ?? "",
      createdAt: row.created_at,
    });
  }
  return { missing: false, cohorts, notes };
}

function memberFrom(row: DoudCampusSignupRow | undefined, signupId: string): CampusCohortMember | null {
  if (!row) return null;
  const person = toCampusRosterPerson(row);
  return {
    signupId,
    email: person.email,
    name: person.name,
    schoolName: person.schoolName,
    townId: person.townId,
  };
}

async function loadCohort(cohortId: string): Promise<CampusCohortRecord | "missing" | null> {
  const desk = await listCampusCohortDesk();
  if (desk.missing) return "missing";
  return desk.cohorts.find((cohort) => cohort.id === cohortId) ?? null;
}

async function signupById(signupId: string): Promise<DoudCampusSignupRow | null> {
  const rows = await listDoudCampusSignups();
  return rows.find((row) => row.id === signupId) ?? null;
}

export async function createCampusCohort(input: {
  name: string;
  programMonth: CampusProgramMonth;
  mix: CampusCohortMix;
  townId: DoudCampusTownId | null;
  dayPair: "mon_wed" | "tue_thu";
  timeOfDay: string;
}): Promise<CampusCohortRecord> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  const group = await createDoudCampusGroup(input.name);
  const { data, error } = await admin
    .from("doud_campus_cohorts")
    .insert({
      name: input.name,
      program_month: input.programMonth,
      mix: input.mix,
      town_id: input.townId,
      day_pair: input.dayPair,
      time_of_day: input.timeOfDay,
      lounge_group_id: group.id,
      status: "forming",
    })
    .select("id")
    .single();
  if (error || !data) {
    if (error && missingTable(error.message)) throw new Error(DOUD_CAMPUS_COHORT_MIGRATION);
    throw new Error(error?.message || "Could not create cohort");
  }
  const created = await loadCohort(String((data as { id: string }).id));
  if (created === "missing" || !created) throw new Error("Could not create cohort");
  return created;
}

export async function setCampusCohortStatus(input: {
  cohortId: string;
  status: "forming" | "locked";
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  const { error } = await admin
    .from("doud_campus_cohorts")
    .update({ status: input.status, updated_at: new Date().toISOString() })
    .eq("id", input.cohortId);
  if (error) {
    if (missingTable(error.message)) throw new Error(DOUD_CAMPUS_COHORT_MIGRATION);
    throw new Error(error.message);
  }
}

export async function placeCampusSignup(input: {
  cohortId: string;
  signupId: string;
  adminEmail: string;
  /** Manual move from the name menu. Skips city and time checks. Still refuses a locked or full cohort. */
  force?: boolean;
}): Promise<void> {
  const cohort = await loadCohort(input.cohortId);
  if (cohort === "missing") throw new Error(DOUD_CAMPUS_COHORT_MIGRATION);
  if (!cohort) throw new ChatMessageValidationError("Cohort not found");
  const signup = await signupById(input.signupId);
  if (!signup) throw new ChatMessageValidationError("Signup not found");
  const person = toCampusRosterPerson(signup);
  const already = cohort.members.some((member) => member.signupId === signup.id);
  if (!already) {
    if (input.force) {
      if (cohort.status === "locked") throw new ChatMessageValidationError("Cohort is locked");
      if (cohort.placed >= 20) throw new ChatMessageValidationError("Cohort is full");
    } else {
      const blockers = placementBlockers(cohort, person);
      if (blockers.length) throw new ChatMessageValidationError(blockers[0]!);
    }
  }

  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  const existing = await admin
    .from("doud_campus_placements")
    .select("cohort_id, program_month")
    .eq("signup_id", signup.id)
    .eq("program_month", cohort.programMonth)
    .maybeSingle();
  if (existing.error) {
    if (missingTable(existing.error.message)) throw new Error(DOUD_CAMPUS_COHORT_MIGRATION);
    throw new Error(existing.error.message);
  }
  const previousId = (existing.data as { cohort_id?: string } | null)?.cohort_id ?? null;
  if (previousId && previousId !== cohort.id) {
    const previous = await loadCohort(previousId);
    if (previous && previous !== "missing" && previous.loungeGroupId) {
      await removeDoudCampusGroupMember({ groupId: previous.loungeGroupId, email: signup.email }).catch(
        () => undefined,
      );
    }
    const moved = await admin
      .from("doud_campus_placements")
      .update({
        cohort_id: cohort.id,
        placed_by: input.adminEmail.slice(0, 200),
        created_at: new Date().toISOString(),
      })
      .eq("signup_id", signup.id)
      .eq("program_month", cohort.programMonth);
    if (moved.error) throw new Error(moved.error.message);
  } else if (!previousId) {
    const inserted = await admin.from("doud_campus_placements").insert({
      cohort_id: cohort.id,
      signup_id: signup.id,
      program_month: cohort.programMonth,
      placed_by: input.adminEmail.slice(0, 200),
    });
    if (inserted.error) {
      if (inserted.error.code === "23505") {
        throw new ChatMessageValidationError("Already placed this month");
      }
      if (missingTable(inserted.error.message)) throw new Error(DOUD_CAMPUS_COHORT_MIGRATION);
      throw new Error(inserted.error.message);
    }
  }
  if (cohort.loungeGroupId) {
    await addDoudCampusGroupMember({ groupId: cohort.loungeGroupId, email: signup.email });
  }
}

export async function unplaceCampusSignup(input: { cohortId: string; signupId: string }): Promise<void> {
  const cohort = await loadCohort(input.cohortId);
  if (cohort === "missing") throw new Error(DOUD_CAMPUS_COHORT_MIGRATION);
  if (!cohort) throw new ChatMessageValidationError("Cohort not found");
  const member = cohort.members.find((item) => item.signupId === input.signupId);
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  const { error } = await admin
    .from("doud_campus_placements")
    .delete()
    .eq("cohort_id", input.cohortId)
    .eq("signup_id", input.signupId);
  if (error) {
    if (missingTable(error.message)) throw new Error(DOUD_CAMPUS_COHORT_MIGRATION);
    throw new Error(error.message);
  }
  if (member && cohort.loungeGroupId) {
    await removeDoudCampusGroupMember({ groupId: cohort.loungeGroupId, email: member.email }).catch(
      () => undefined,
    );
  }
}

export async function addCampusLearningNote(input: {
  signupId: string;
  signal: CampusLearningSignal;
  body: string;
  adminEmail: string;
}): Promise<void> {
  const signup = await signupById(input.signupId);
  if (!signup) throw new ChatMessageValidationError("Signup not found");
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  const desk = await listCampusCohortDesk();
  const cohort = desk.cohorts.find((item) => item.members.some((member) => member.signupId === signup.id));
  const { error } = await admin.from("doud_campus_learning_notes").insert({
    signup_id: signup.id,
    cohort_id: cohort?.id ?? null,
    signal: input.signal,
    body: input.body,
    author_email: input.adminEmail.slice(0, 200),
  });
  if (error) {
    if (missingTable(error.message)) throw new Error(DOUD_CAMPUS_COHORT_MIGRATION);
    throw new Error(error.message);
  }
}

export async function shuffleCampusMonth(input: {
  month: CampusProgramMonth;
  adminEmail: string;
}): Promise<{ placed: number; created: number }> {
  const desk = await listCampusCohortDesk();
  if (desk.missing) throw new Error(DOUD_CAMPUS_COHORT_MIGRATION);
  const signups = await listDoudCampusSignups();
  const noteBySignup = new Map(desk.notes.map((note) => [note.signupId, note.signal]));
  const plan = planCampusShuffle({
    month: input.month,
    people: signups.map((row) => {
      const person = toCampusRosterPerson(row);
      return {
        id: person.id,
        name: person.name,
        townId: person.townId,
        primaryKey: person.primaryKey,
        timeKeys: person.timeKeys,
        signal: noteBySignup.get(person.id) ?? null,
      };
    }),
    cohorts: desk.cohorts.map((cohort) => ({
      id: cohort.id,
      programMonth: cohort.programMonth,
      mix: cohort.mix,
      townId: cohort.townId,
      dayPair: cohort.dayPair,
      timeOfDay: cohort.timeOfDay,
      status: cohort.status,
      placed: cohort.placed,
      memberIds: cohort.members.map((member) => member.signupId),
    })),
  });

  for (const row of plan.unplace) {
    await unplaceCampusSignup({ cohortId: row.cohortId, signupId: row.signupId });
  }
  const ids = new Map<string, string>();
  for (const row of plan.create) {
    const created = await createCampusCohort({
      name: row.name,
      programMonth: row.programMonth,
      mix: row.mix,
      townId: row.townId,
      dayPair: row.dayPair,
      timeOfDay: row.timeOfDay,
    });
    ids.set(row.key, created.id);
  }
  for (const row of plan.place) {
    const cohortId = ids.get(row.cohortKey) ?? row.cohortKey;
    await placeCampusSignup({
      cohortId,
      signupId: row.signupId,
      adminEmail: input.adminEmail,
    });
  }
  return { placed: plan.place.length, created: plan.create.length };
}
