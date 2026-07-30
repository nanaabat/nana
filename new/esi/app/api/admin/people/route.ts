import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import {
  createPerson,
  getPersonById,
  listOnboardingItems,
  listPeople,
  listPersonEvents,
  syncHeadLeadsIntoPeople,
  updateOnboardingItem,
  updatePerson,
  type PersonRelationship,
  type PersonStatus,
} from "@/lib/db/people";
import {
  getPersonCompensation,
  upsertPersonCompensation,
  type EmploymentClass,
  type EquityType,
} from "@/lib/db/people-compensation";
import { checklistForRelationship } from "@/lib/people/us-employment";

const RELATIONSHIPS = new Set<PersonRelationship>([
  "employee",
  "contractor",
  "intern",
  "advisor",
  "founder",
]);

const STATUSES = new Set<PersonStatus>([
  "offer_accepted",
  "onboarding",
  "active",
  "leave",
  "ended",
  "alumni",
]);

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "people_ops");
  if (!gate.ok) return gate.response;

  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  const sync = url.searchParams.get("sync");

  if (sync === "head_leads") {
    const synced = await syncHeadLeadsIntoPeople(gate.admin.id);
    return jsonOk(request, { ok: true, synced });
  }

  if (id) {
    const person = await getPersonById(id);
    if (!person) {
      return jsonError(request, 404, { code: "not_found", message: "Person not found" });
    }
    const [onboarding, events, compensation] = await Promise.all([
      listOnboardingItems(id),
      listPersonEvents(id),
      getPersonCompensation(id),
    ]);
    return jsonOk(request, {
      ok: true,
      person,
      onboarding,
      events,
      compensation,
      usa_checklist_template: checklistForRelationship(person.relationship),
    });
  }

  const relationship = url.searchParams.get("relationship") ?? "all";
  const status = url.searchParams.get("status") ?? "all";
  const q = url.searchParams.get("q") ?? undefined;

  const people = await listPeople({
    relationship:
      relationship === "all" || RELATIONSHIPS.has(relationship as PersonRelationship)
        ? (relationship as PersonRelationship | "all")
        : "all",
    status:
      status === "all" || STATUSES.has(status as PersonStatus)
        ? (status as PersonStatus | "all")
        : "all",
    q,
  });

  return jsonOk(request, { ok: true, people });
}

export async function POST(request: Request) {
  const gate = await requireAdminCapability(request, "people_ops");
  if (!gate.ok) return gate.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const action = typeof body.action === "string" ? body.action : "create";

  if (action === "sync_head_leads") {
    const synced = await syncHeadLeadsIntoPeople(gate.admin.id);
    return jsonOk(request, { ok: true, synced });
  }

  if (action === "update") {
    const id = typeof body.id === "string" ? body.id : "";
    if (!id) {
      return jsonError(request, 400, { code: "missing_id", message: "id required" });
    }
    const patch = (body.patch ?? {}) as Record<string, unknown>;
    const result = await updatePerson({
      id,
      adminUserId: gate.admin.id,
      actorEmail: gate.admin.email,
      patch: {
        displayName: typeof patch.displayName === "string" ? patch.displayName : undefined,
        preferredName:
          patch.preferredName === null || typeof patch.preferredName === "string"
            ? (patch.preferredName as string | null)
            : undefined,
        relationship:
          typeof patch.relationship === "string" &&
          RELATIONSHIPS.has(patch.relationship as PersonRelationship)
            ? (patch.relationship as PersonRelationship)
            : undefined,
        status:
          typeof patch.status === "string" && STATUSES.has(patch.status as PersonStatus)
            ? (patch.status as PersonStatus)
            : undefined,
        title:
          patch.title === null || typeof patch.title === "string"
            ? (patch.title as string | null)
            : undefined,
        department:
          patch.department === null || typeof patch.department === "string"
            ? (patch.department as string | null)
            : undefined,
        managerPersonId:
          patch.managerPersonId === null || typeof patch.managerPersonId === "string"
            ? (patch.managerPersonId as string | null)
            : undefined,
        startDate:
          patch.startDate === null || typeof patch.startDate === "string"
            ? (patch.startDate as string | null)
            : undefined,
        endDate:
          patch.endDate === null || typeof patch.endDate === "string"
            ? (patch.endDate as string | null)
            : undefined,
        notes:
          patch.notes === null || typeof patch.notes === "string"
            ? (patch.notes as string | null)
            : undefined,
      },
    });
    if (!result.ok) {
      return jsonError(request, result.reason === "not_found" ? 404 : 502, {
        code: result.reason,
        message: "Could not update person",
      });
    }
    return jsonOk(request, { ok: true, person: result.person });
  }

  if (action === "onboarding") {
    const itemId = typeof body.itemId === "string" ? body.itemId : "";
    const status = body.status;
    if (!itemId || (status !== "todo" && status !== "done" && status !== "skipped")) {
      return jsonError(request, 400, {
        code: "invalid_onboarding",
        message: "itemId and status required",
      });
    }
    const item = await updateOnboardingItem({
      id: itemId,
      status,
      notes: typeof body.notes === "string" ? body.notes : null,
      adminUserId: gate.admin.id,
    });
    if (!item) {
      return jsonError(request, 502, { code: "onboarding_failed", message: "Update failed" });
    }
    return jsonOk(request, { ok: true, item });
  }

  if (action === "upsert_compensation") {
    const id = typeof body.id === "string" ? body.id : "";
    if (!id) {
      return jsonError(request, 400, { code: "missing_id", message: "id required" });
    }
    const patch = (body.patch ?? {}) as Record<string, unknown>;
    const employmentClass =
      typeof patch.employment_class === "string"
        ? (patch.employment_class as EmploymentClass)
        : undefined;
    const equityType =
      typeof patch.equity_type === "string" ? (patch.equity_type as EquityType) : undefined;
    const comp = await upsertPersonCompensation({
      personId: id,
      updatedBy: gate.admin.email,
      patch: {
        employment_class: employmentClass,
        work_country:
          typeof patch.work_country === "string" ? patch.work_country : undefined,
        work_state:
          patch.work_state === null || typeof patch.work_state === "string"
            ? (patch.work_state as string | null)
            : undefined,
        currency: typeof patch.currency === "string" ? patch.currency : undefined,
        base_salary_cents:
          patch.base_salary_cents === null || typeof patch.base_salary_cents === "number"
            ? (patch.base_salary_cents as number | null)
            : undefined,
        bonus_target_percent:
          patch.bonus_target_percent === null ||
          typeof patch.bonus_target_percent === "number"
            ? (patch.bonus_target_percent as number | null)
            : undefined,
        bonus_target_cents:
          patch.bonus_target_cents === null || typeof patch.bonus_target_cents === "number"
            ? (patch.bonus_target_cents as number | null)
            : undefined,
        equity_type: equityType,
        equity_percent:
          patch.equity_percent === null || typeof patch.equity_percent === "number"
            ? (patch.equity_percent as number | null)
            : undefined,
        equity_shares:
          patch.equity_shares === null || typeof patch.equity_shares === "number"
            ? (patch.equity_shares as number | null)
            : undefined,
        strike_price_cents:
          patch.strike_price_cents === null || typeof patch.strike_price_cents === "number"
            ? (patch.strike_price_cents as number | null)
            : undefined,
        vesting_months:
          typeof patch.vesting_months === "number" ? patch.vesting_months : undefined,
        cliff_months:
          typeof patch.cliff_months === "number" ? patch.cliff_months : undefined,
        vesting_start:
          patch.vesting_start === null || typeof patch.vesting_start === "string"
            ? (patch.vesting_start as string | null)
            : undefined,
        offer_letter_url:
          patch.offer_letter_url === null || typeof patch.offer_letter_url === "string"
            ? (patch.offer_letter_url as string | null)
            : undefined,
        usa_checklist:
          patch.usa_checklist &&
          typeof patch.usa_checklist === "object" &&
          !Array.isArray(patch.usa_checklist)
            ? (patch.usa_checklist as Record<string, boolean>)
            : undefined,
        notes:
          patch.notes === null || typeof patch.notes === "string"
            ? (patch.notes as string | null)
            : undefined,
      },
    });
    if (!comp) {
      return jsonError(request, 502, {
        code: "comp_failed",
        message:
          "Could not save compensation. Apply migration 20260715190000_people_compensation_founder.sql if missing.",
      });
    }
    return jsonOk(request, { ok: true, compensation: comp });
  }

  const email = typeof body.email === "string" ? body.email.trim() : "";
  const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
  const relationship =
    typeof body.relationship === "string" && RELATIONSHIPS.has(body.relationship as PersonRelationship)
      ? (body.relationship as PersonRelationship)
      : "employee";

  if (!email || !displayName) {
    return jsonError(request, 400, {
      code: "missing_fields",
      message: "email and displayName required",
    });
  }

  const result = await createPerson({
    email,
    displayName,
    relationship,
    status:
      typeof body.status === "string" && STATUSES.has(body.status as PersonStatus)
        ? (body.status as PersonStatus)
        : undefined,
    title: typeof body.title === "string" ? body.title : null,
    department: typeof body.department === "string" ? body.department : null,
    startDate: typeof body.startDate === "string" ? body.startDate : null,
    notes: typeof body.notes === "string" ? body.notes : null,
    adminUserId: gate.admin.id,
    actorEmail: gate.admin.email,
  });

  if (!result.ok) {
    return jsonError(request, result.reason === "email_exists" ? 409 : 502, {
      code: result.reason,
      message:
        result.reason === "email_exists"
          ? "A person with that email already exists"
          : "Could not create person",
    });
  }

  return jsonOk(request, { ok: true, person: result.person });
}
