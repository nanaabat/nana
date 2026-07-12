import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import {
  createChangelogEntry,
  fetchAdminChangelog,
  type ChangelogInput,
} from "@/lib/db/team-content";

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "changelog_publish");
  if (!gate.ok) return gate.response;

  const items = await fetchAdminChangelog();
  return jsonOk(request, { items });
}

export async function POST(request: Request) {
  const gate = await requireAdminCapability(request, "changelog_publish");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  let body: ChangelogInput;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  if (!body.title?.trim() || !body.date_label?.trim() || !body.slug?.trim()) {
    return jsonError(request, 400, {
      code: "validation_error",
      message: "slug, title, and date_label are required",
    });
  }

  try {
    const item = await createChangelogEntry(body, admin.id);
    return jsonOk(request, { item }, { status: 201 });
  } catch (e) {
    return jsonError(request, 400, {
      code: "create_failed",
      message: e instanceof Error ? e.message : "Create failed",
    });
  }
}
