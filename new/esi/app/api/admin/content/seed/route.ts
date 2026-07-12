import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { seedBundledChangelog, seedBundledTeamNews } from "@/lib/db/team-content";

export async function POST(request: Request) {
  let body: { kind?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const kind = body.kind?.trim();
  if (kind !== "changelog" && kind !== "team_news") {
    return jsonError(request, 400, {
      code: "invalid_kind",
      message: 'kind must be "changelog" or "team_news"',
    });
  }

  const gate = await requireAdminCapability(
    request,
    kind === "changelog" ? "changelog_publish" : "team_blog_publish",
  );
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  try {
    const created =
      kind === "changelog"
        ? await seedBundledChangelog(admin.id)
        : await seedBundledTeamNews(admin.id);
    return jsonOk(request, { ok: true, created });
  } catch (e) {
    return jsonError(request, 400, {
      code: "seed_failed",
      message: e instanceof Error ? e.message : "Seed failed",
    });
  }
}
