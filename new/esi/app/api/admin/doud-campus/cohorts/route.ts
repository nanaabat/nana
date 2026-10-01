import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { ChatMessageValidationError } from "@/lib/chat/message-security";
import {
  addCampusLearningNote,
  createCampusCohort,
  listCampusCohortDesk,
  placeCampusSignup,
  setCampusCohortStatus,
  shuffleCampusMonth,
  unplaceCampusSignup,
} from "@/lib/db/doud-campus-cohorts";
import { parseCohortCreate, parseLearningNote } from "@/lib/doud-campus/placement";

const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function requireEditor(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin?.email) {
    return {
      ok: false as const,
      response: jsonError(request, 403, { code: "forbidden", message: "Staff only" }),
    };
  }
  return { ok: true as const, admin };
}

export async function GET(request: Request) {
  const gate = await requireEditor(request);
  if (!gate.ok) return gate.response;
  try {
    const desk = await listCampusCohortDesk();
    return jsonOk(request, desk);
  } catch (error) {
    return jsonError(request, 503, {
      code: "cohorts_failed",
      message: error instanceof Error ? error.message : "Could not load cohorts",
    });
  }
}

export async function POST(request: Request) {
  const gate = await requireEditor(request);
  if (!gate.ok) return gate.response;
  const adminEmail = gate.admin.email?.trim() ?? "";
  if (!adminEmail) {
    return jsonError(request, 403, { code: "forbidden", message: "Staff only" });
  }
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }
  const action = typeof body.action === "string" ? body.action.trim().toLowerCase() : "";
  try {
    if (action === "create") {
      const parsed = parseCohortCreate(body);
      if (!parsed.ok) {
        return jsonError(request, 400, { code: "invalid_cohort", message: parsed.message });
      }
      const cohort = await createCampusCohort(parsed.value);
      return jsonOk(request, { cohort }, { status: 201 });
    }
    if (action === "shuffle") {
      const month = Number(body.programMonth);
      if (month !== 1 && month !== 2 && month !== 3) {
        return jsonError(request, 400, { code: "invalid_cohort", message: "Choose month 1, 2, or 3" });
      }
      const result = await shuffleCampusMonth({ month, adminEmail });
      return jsonOk(request, result);
    }
    if (action === "place" || action === "unplace" || action === "lock" || action === "note") {
      const cohortId = typeof body.cohortId === "string" ? body.cohortId.trim() : "";
      const signupId = typeof body.signupId === "string" ? body.signupId.trim() : "";
      if ((action === "place" || action === "unplace" || action === "lock") && !ID_RE.test(cohortId)) {
        return jsonError(request, 400, { code: "invalid_cohort", message: "Cohort required" });
      }
      if ((action === "place" || action === "unplace" || action === "note") && !ID_RE.test(signupId)) {
        return jsonError(request, 400, { code: "invalid_signup", message: "Signup required" });
      }
      if (action === "place") {
        await placeCampusSignup({
          cohortId,
          signupId,
          adminEmail,
          force: body.force === true,
        });
        return jsonOk(request, { ok: true });
      }
      if (action === "unplace") {
        await unplaceCampusSignup({ cohortId, signupId });
        return jsonOk(request, { ok: true });
      }
      if (action === "lock") {
        const status = body.status === "locked" ? "locked" : body.status === "forming" ? "forming" : "";
        if (!status) return jsonError(request, 400, { code: "invalid_cohort", message: "Status required" });
        await setCampusCohortStatus({ cohortId, status });
        return jsonOk(request, { ok: true });
      }
      const parsed = parseLearningNote(body);
      if (!parsed.ok) return jsonError(request, 400, { code: "invalid_note", message: parsed.message });
      await addCampusLearningNote({
        signupId,
        signal: parsed.value.signal,
        body: parsed.value.body,
        adminEmail,
      });
      return jsonOk(request, { ok: true });
    }
    return jsonError(request, 400, { code: "invalid_action", message: "action required" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update cohort";
    if (error instanceof ChatMessageValidationError) {
      return jsonError(request, 400, { code: "invalid_cohort", message });
    }
    return jsonError(request, 503, { code: "cohorts_failed", message });
  }
}
