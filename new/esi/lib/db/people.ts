import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export type PersonRelationship =
  | "employee"
  | "contractor"
  | "intern"
  | "advisor"
  | "founder";

export type PersonStatus =
  | "offer_accepted"
  | "onboarding"
  | "active"
  | "leave"
  | "ended"
  | "alumni";

export type OnboardingItemKind =
  | "welcome_email"
  | "admin_access"
  | "beta_tester"
  | "tools_accounts"
  | "legal_docs"
  | "start_date_set"
  | "custom";

export type OnboardingItemStatus = "todo" | "done" | "skipped";

export type PersonRow = {
  id: string;
  email: string;
  display_name: string;
  preferred_name: string | null;
  user_id: string | null;
  relationship: PersonRelationship;
  status: PersonStatus;
  title: string | null;
  department: string | null;
  manager_person_id: string | null;
  start_date: string | null;
  end_date: string | null;
  careers_application_id: string | null;
  head_lead_id: string | null;
  notes: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type PersonOnboardingItem = {
  id: string;
  person_id: string;
  kind: OnboardingItemKind;
  label: string;
  status: OnboardingItemStatus;
  sort_order: number;
  completed_at: string | null;
  completed_by: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type PersonEvent = {
  id: string;
  person_id: string;
  event_type: string;
  from_status: string | null;
  to_status: string | null;
  summary: string;
  actor_user_id: string | null;
  actor_email: string | null;
  meta: Record<string, unknown>;
  created_at: string;
};

const PERSON_SELECT =
  "id, email, display_name, preferred_name, user_id, relationship, status, title, department, manager_person_id, start_date, end_date, careers_application_id, head_lead_id, notes, created_by, updated_by, created_at, updated_at";

const DEFAULT_EMPLOYEE_ONBOARDING: { kind: OnboardingItemKind; label: string; sort_order: number }[] =
  [
    { kind: "welcome_email", label: "Send welcome / start email", sort_order: 10 },
    { kind: "start_date_set", label: "Confirm start date", sort_order: 20 },
    { kind: "legal_docs", label: "Employment / IP agreements signed", sort_order: 30 },
    { kind: "tools_accounts", label: "Provision tools (email, GitHub, etc.)", sort_order: 40 },
    { kind: "admin_access", label: "Grant admin console access if needed", sort_order: 50 },
    { kind: "beta_tester", label: "Add as team beta tester (product access)", sort_order: 60 },
  ];

const DEFAULT_CONTRACTOR_ONBOARDING: {
  kind: OnboardingItemKind;
  label: string;
  sort_order: number;
}[] = [
  { kind: "legal_docs", label: "Head Lead / contractor agreement signed", sort_order: 10 },
  { kind: "tools_accounts", label: "Lead portal + invite codes ready", sort_order: 20 },
  { kind: "beta_tester", label: "Product access as head_lead cohort", sort_order: 30 },
];

const DEFAULT_FOUNDER_ONBOARDING: {
  kind: OnboardingItemKind;
  label: string;
  sort_order: number;
}[] = [
  { kind: "legal_docs", label: "Founder / IP agreements signed", sort_order: 10 },
  { kind: "start_date_set", label: "Vesting start / incorporation dates set", sort_order: 20 },
  { kind: "tools_accounts", label: "Admin + banking / payroll access", sort_order: 30 },
  { kind: "admin_access", label: "Full Admin OS access", sort_order: 40 },
];

const DEFAULT_ADVISOR_ONBOARDING: {
  kind: OnboardingItemKind;
  label: string;
  sort_order: number;
}[] = [
  { kind: "legal_docs", label: "Advisor agreement + COI on file", sort_order: 10 },
  { kind: "tools_accounts", label: "Light access / email alias if needed", sort_order: 20 },
];

function mapPerson(raw: Record<string, unknown>): PersonRow {
  return {
    id: String(raw.id),
    email: String(raw.email).toLowerCase(),
    display_name: String(raw.display_name),
    preferred_name: (raw.preferred_name as string | null) ?? null,
    user_id: (raw.user_id as string | null) ?? null,
    relationship: raw.relationship as PersonRelationship,
    status: raw.status as PersonStatus,
    title: (raw.title as string | null) ?? null,
    department: (raw.department as string | null) ?? null,
    manager_person_id: (raw.manager_person_id as string | null) ?? null,
    start_date: (raw.start_date as string | null) ?? null,
    end_date: (raw.end_date as string | null) ?? null,
    careers_application_id: (raw.careers_application_id as string | null) ?? null,
    head_lead_id: (raw.head_lead_id as string | null) ?? null,
    notes: (raw.notes as string | null) ?? null,
    created_by: (raw.created_by as string | null) ?? null,
    updated_by: (raw.updated_by as string | null) ?? null,
    created_at: String(raw.created_at),
    updated_at: String(raw.updated_at),
  };
}

async function recordPersonEvent(params: {
  personId: string;
  eventType: string;
  summary: string;
  fromStatus?: string | null;
  toStatus?: string | null;
  actorUserId?: string | null;
  actorEmail?: string | null;
  meta?: Record<string, unknown>;
}) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  await admin.from("esi_people_events").insert({
    person_id: params.personId,
    event_type: params.eventType,
    from_status: params.fromStatus ?? null,
    to_status: params.toStatus ?? null,
    summary: params.summary.slice(0, 500),
    actor_user_id: params.actorUserId ?? null,
    actor_email: params.actorEmail?.toLowerCase() ?? null,
    meta: params.meta ?? {},
  });
}

async function seedOnboarding(
  personId: string,
  relationship: PersonRelationship,
): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;

  const { count } = await admin
    .from("esi_people_onboarding_items")
    .select("id", { count: "exact", head: true })
    .eq("person_id", personId);
  if ((count ?? 0) > 0) return;

  const defaults =
    relationship === "contractor"
      ? DEFAULT_CONTRACTOR_ONBOARDING
      : relationship === "founder"
        ? DEFAULT_FOUNDER_ONBOARDING
        : relationship === "advisor"
          ? DEFAULT_ADVISOR_ONBOARDING
          : DEFAULT_EMPLOYEE_ONBOARDING;

  await admin.from("esi_people_onboarding_items").insert(
    defaults.map((d) => ({
      person_id: personId,
      kind: d.kind,
      label: d.label,
      sort_order: d.sort_order,
      status: "todo",
    })),
  );
}

export async function listPeople(params?: {
  relationship?: PersonRelationship | "all";
  status?: PersonStatus | "all";
  q?: string;
  limit?: number;
}): Promise<PersonRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  let query = admin
    .from("esi_people")
    .select(PERSON_SELECT)
    .order("updated_at", { ascending: false })
    .limit(params?.limit ?? 200);

  if (params?.relationship && params.relationship !== "all") {
    query = query.eq("relationship", params.relationship);
  }
  if (params?.status && params.status !== "all") {
    query = query.eq("status", params.status);
  }
  if (params?.q?.trim()) {
    const q = params.q.trim();
    query = query.or(
      `display_name.ilike.%${q}%,email.ilike.%${q}%,title.ilike.%${q}%,department.ilike.%${q}%`,
    );
  }

  const { data, error } = await query;
  if (error || !data) return [];
  return data.map((row) => mapPerson(row as Record<string, unknown>));
}

export async function getPersonById(id: string): Promise<PersonRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("esi_people")
    .select(PERSON_SELECT)
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return mapPerson(data as Record<string, unknown>);
}

export async function getPersonByEmail(email: string): Promise<PersonRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("esi_people")
    .select(PERSON_SELECT)
    .eq("email", email.trim().toLowerCase())
    .maybeSingle();
  if (error || !data) return null;
  return mapPerson(data as Record<string, unknown>);
}

export async function upsertPersonFromHire(params: {
  email: string;
  displayName: string;
  title?: string | null;
  department?: string | null;
  careersApplicationId: string;
  adminUserId: string;
  actorEmail?: string | null;
}): Promise<{ ok: true; person: PersonRow; created: boolean } | { ok: false; reason: string }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const email = params.email.trim().toLowerCase();
  const existing = await getPersonByEmail(email);
  const now = new Date().toISOString();

  if (existing) {
    const { data, error } = await admin
      .from("esi_people")
      .update({
        display_name: params.displayName.trim() || existing.display_name,
        title: params.title?.trim() || existing.title,
        department: params.department?.trim() || existing.department,
        careers_application_id: params.careersApplicationId,
        relationship: existing.relationship === "contractor" ? "employee" : existing.relationship,
        status:
          existing.status === "ended" || existing.status === "alumni"
            ? "offer_accepted"
            : existing.status,
        updated_by: params.adminUserId,
        updated_at: now,
      })
      .eq("id", existing.id)
      .select(PERSON_SELECT)
      .single();

    if (error || !data) return { ok: false, reason: error?.message ?? "update_failed" };
    const person = mapPerson(data as Record<string, unknown>);
    await recordPersonEvent({
      personId: person.id,
      eventType: "linked_careers",
      summary: `Linked careers hire ${params.careersApplicationId}`,
      actorUserId: params.adminUserId,
      actorEmail: params.actorEmail,
      meta: { careersApplicationId: params.careersApplicationId },
    });
    await admin
      .from("careers_applications")
      .update({ person_id: person.id, updated_at: now })
      .eq("id", params.careersApplicationId);
    return { ok: true, person, created: false };
  }

  const { data, error } = await admin
    .from("esi_people")
    .insert({
      email,
      display_name: params.displayName.trim() || email,
      relationship: "employee",
      status: "offer_accepted",
      title: params.title?.trim() || null,
      department: params.department?.trim() || "Engineering",
      careers_application_id: params.careersApplicationId,
      created_by: params.adminUserId,
      updated_by: params.adminUserId,
    })
    .select(PERSON_SELECT)
    .single();

  if (error || !data) return { ok: false, reason: error?.message ?? "insert_failed" };
  const person = mapPerson(data as Record<string, unknown>);

  await seedOnboarding(person.id, "employee");
  await recordPersonEvent({
    personId: person.id,
    eventType: "created",
    summary: `Hired from careers as ${person.title ?? "employee"}`,
    toStatus: person.status,
    actorUserId: params.adminUserId,
    actorEmail: params.actorEmail,
    meta: { careersApplicationId: params.careersApplicationId },
  });
  await admin
    .from("careers_applications")
    .update({ person_id: person.id, updated_at: now })
    .eq("id", params.careersApplicationId);

  return { ok: true, person, created: true };
}

export async function upsertPersonFromHeadLead(params: {
  headLeadId: string;
  email: string;
  displayName: string;
  adminUserId?: string | null;
  actorEmail?: string | null;
}): Promise<PersonRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const email = params.email.trim().toLowerCase();
  const existing = await getPersonByEmail(email);
  const now = new Date().toISOString();

  if (existing) {
    const { data, error } = await admin
      .from("esi_people")
      .update({
        display_name: params.displayName.trim() || existing.display_name,
        head_lead_id: params.headLeadId,
        relationship: "contractor",
        title: existing.title ?? "Head Beta Lead",
        department: existing.department ?? "Growth",
        updated_by: params.adminUserId ?? null,
        updated_at: now,
      })
      .eq("id", existing.id)
      .select(PERSON_SELECT)
      .single();
    if (error || !data) return null;
    const person = mapPerson(data as Record<string, unknown>);
    await recordPersonEvent({
      personId: person.id,
      eventType: "linked_head_lead",
      summary: `Linked Head Lead ${params.headLeadId}`,
      actorUserId: params.adminUserId,
      actorEmail: params.actorEmail,
    });
    return person;
  }

  const { data, error } = await admin
    .from("esi_people")
    .insert({
      email,
      display_name: params.displayName.trim() || email,
      relationship: "contractor",
      status: "active",
      title: "Head Beta Lead",
      department: "Growth",
      head_lead_id: params.headLeadId,
      created_by: params.adminUserId ?? null,
      updated_by: params.adminUserId ?? null,
    })
    .select(PERSON_SELECT)
    .single();

  if (error || !data) return null;
  const person = mapPerson(data as Record<string, unknown>);
  await seedOnboarding(person.id, "contractor");
  await recordPersonEvent({
    personId: person.id,
    eventType: "created",
    summary: "Added as Head Beta Lead contractor",
    toStatus: person.status,
    actorUserId: params.adminUserId,
    actorEmail: params.actorEmail,
    meta: { headLeadId: params.headLeadId },
  });
  return person;
}

export async function createPerson(params: {
  email: string;
  displayName: string;
  relationship: PersonRelationship;
  status?: PersonStatus;
  title?: string | null;
  department?: string | null;
  startDate?: string | null;
  notes?: string | null;
  adminUserId: string;
  actorEmail?: string | null;
}): Promise<{ ok: true; person: PersonRow } | { ok: false; reason: string }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const email = params.email.trim().toLowerCase();
  if (await getPersonByEmail(email)) {
    return { ok: false, reason: "email_exists" };
  }

  const status = params.status ?? (params.relationship === "employee" ? "offer_accepted" : "active");
  const { data, error } = await admin
    .from("esi_people")
    .insert({
      email,
      display_name: params.displayName.trim(),
      relationship: params.relationship,
      status,
      title: params.title?.trim() || null,
      department: params.department?.trim() || null,
      start_date: params.startDate || null,
      notes: params.notes?.trim() || null,
      created_by: params.adminUserId,
      updated_by: params.adminUserId,
    })
    .select(PERSON_SELECT)
    .single();

  if (error || !data) return { ok: false, reason: error?.message ?? "insert_failed" };
  const person = mapPerson(data as Record<string, unknown>);
  await seedOnboarding(person.id, params.relationship);
  await recordPersonEvent({
    personId: person.id,
    eventType: "created",
    summary: `Added as ${params.relationship}`,
    toStatus: status,
    actorUserId: params.adminUserId,
    actorEmail: params.actorEmail,
  });
  return { ok: true, person };
}

export async function updatePerson(params: {
  id: string;
  patch: Partial<{
    displayName: string;
    preferredName: string | null;
    relationship: PersonRelationship;
    status: PersonStatus;
    title: string | null;
    department: string | null;
    managerPersonId: string | null;
    startDate: string | null;
    endDate: string | null;
    notes: string | null;
  }>;
  adminUserId: string;
  actorEmail?: string | null;
}): Promise<{ ok: true; person: PersonRow } | { ok: false; reason: string }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const current = await getPersonById(params.id);
  if (!current) return { ok: false, reason: "not_found" };

  const p = params.patch;
  const update: Record<string, unknown> = {
    updated_by: params.adminUserId,
    updated_at: new Date().toISOString(),
  };
  if (p.displayName !== undefined) update.display_name = p.displayName.trim();
  if (p.preferredName !== undefined) update.preferred_name = p.preferredName?.trim() || null;
  if (p.relationship !== undefined) update.relationship = p.relationship;
  if (p.status !== undefined) update.status = p.status;
  if (p.title !== undefined) update.title = p.title?.trim() || null;
  if (p.department !== undefined) update.department = p.department?.trim() || null;
  if (p.managerPersonId !== undefined) update.manager_person_id = p.managerPersonId;
  if (p.startDate !== undefined) update.start_date = p.startDate;
  if (p.endDate !== undefined) update.end_date = p.endDate;
  if (p.notes !== undefined) update.notes = p.notes?.trim() || null;

  const { data, error } = await admin
    .from("esi_people")
    .update(update)
    .eq("id", params.id)
    .select(PERSON_SELECT)
    .single();

  if (error || !data) return { ok: false, reason: error?.message ?? "update_failed" };
  const person = mapPerson(data as Record<string, unknown>);

  if (p.status && p.status !== current.status) {
    await recordPersonEvent({
      personId: person.id,
      eventType: "status_changed",
      summary: `Status ${current.status} → ${p.status}`,
      fromStatus: current.status,
      toStatus: p.status,
      actorUserId: params.adminUserId,
      actorEmail: params.actorEmail,
    });
  } else {
    await recordPersonEvent({
      personId: person.id,
      eventType: "profile_updated",
      summary: "Profile updated",
      actorUserId: params.adminUserId,
      actorEmail: params.actorEmail,
    });
  }

  return { ok: true, person };
}

export async function listOnboardingItems(
  personId: string,
): Promise<PersonOnboardingItem[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("esi_people_onboarding_items")
    .select("*")
    .eq("person_id", personId)
    .order("sort_order", { ascending: true });
  if (error || !data) return [];
  return data as PersonOnboardingItem[];
}

export async function updateOnboardingItem(params: {
  id: string;
  status: OnboardingItemStatus;
  notes?: string | null;
  adminUserId: string;
}): Promise<PersonOnboardingItem | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const now = new Date().toISOString();
  const { data, error } = await admin
    .from("esi_people_onboarding_items")
    .update({
      status: params.status,
      notes: params.notes?.trim() || null,
      completed_at: params.status === "done" ? now : null,
      completed_by: params.status === "done" ? params.adminUserId : null,
      updated_at: now,
    })
    .eq("id", params.id)
    .select("*")
    .single();
  if (error || !data) return null;

  const item = data as PersonOnboardingItem;
  await recordPersonEvent({
    personId: item.person_id,
    eventType: "onboarding_item",
    summary: `Onboarding ${item.label}: ${params.status}`,
    actorUserId: params.adminUserId,
    meta: { itemId: item.id, kind: item.kind, status: params.status },
  });
  return item;
}

export async function listPersonEvents(
  personId: string,
  limit = 40,
): Promise<PersonEvent[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("esi_people_events")
    .select("*")
    .eq("person_id", personId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return data as PersonEvent[];
}

export async function syncHeadLeadsIntoPeople(adminUserId?: string | null): Promise<number> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return 0;
  const { data: leads } = await admin
    .from("head_beta_leads")
    .select("id, email, display_name, status")
    .in("status", ["invited", "active", "paused"]);
  if (!leads?.length) return 0;

  let synced = 0;
  for (const lead of leads) {
    const person = await upsertPersonFromHeadLead({
      headLeadId: String(lead.id),
      email: String(lead.email),
      displayName: String(lead.display_name),
      adminUserId,
    });
    if (person) synced += 1;
  }
  return synced;
}

export function departmentForRoleSlug(roleSlug: string): string {
  if (roleSlug.includes("design")) return "Design";
  if (roleSlug.includes("growth") || roleSlug.includes("marketing")) return "Growth";
  if (roleSlug.includes("ops") || roleSlug.includes("support")) return "Ops";
  return "Engineering";
}
