import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectRole } from "@/lib/db/project-access";
import { getOooConnectSummary } from "@/lib/db/ooo-chronicle";
import { listUnifiedChronicleTimeline } from "@/lib/db/ooo-chronicle-bridge";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { oooConfigForProject, OOO_CONNECT_COPY } from "@/lib/ooo/chronicle-identity";
import { env } from "@/config/env";

type RouteContext = { params: Promise<{ id: string }> };

/** Connect manifest same vault.id on PC1, PC2, Rhino, web. */
export async function GET(_request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: projectId } = await context.params;
  const role = await getProjectRole(projectId, user.id);
  if (!role) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return NextResponse.json({ error: "Storage not configured" }, { status: 503 });

  const { data: project, error } = await admin
    .from("projects")
    .select("id, title, slug, state_count, updated_at")
    .eq("id", projectId)
    .maybeSingle();

  if (error || !project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const summary = await getOooConnectSummary(projectId);
  const steps = await listUnifiedChronicleTimeline(projectId, 8);
  const origin = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  const { getCanonicalVaultId } = await import("@/lib/vault/resolve-vault-id");
  const { echoSheetBindPayload } = await import("@/lib/vault/sheet-thread");
  const canonicalVaultId = (await getCanonicalVaultId(projectId)) ?? projectId;

  return NextResponse.json({
    ok: true,
    vault_id: canonicalVaultId,
    project_id: projectId,
    echo_sheet_bind: echoSheetBindPayload(),
    role,
    title: project.title,
    slug: project.slug,
    state_count: project.state_count,
    event_count: summary.eventCount,
    last_happened_at: summary.lastHappenedAt,
    copy: OOO_CONNECT_COPY,
    ooo_config: oooConfigForProject({
      projectId,
      title: String(project.title),
      slug: project.slug != null ? String(project.slug) : undefined,
      webOrigin: origin,
    }),
    recent_steps: steps.slice(-5),
    ingest_url: `/api/projects/${projectId}/ooo/events`,
    viewport_url: `/api/projects/${projectId}/ooo/viewport`,
    chronicle_url: `/api/projects/${projectId}/chronicle`,
    replay_url: `/api/projects/${projectId}/replay/events`,
  });
}
