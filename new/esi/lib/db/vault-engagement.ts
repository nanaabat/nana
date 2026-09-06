import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { createSupabaseServerClient } from "@/lib/db/server";

export type VaultTraceRow = {
  id: string;
  projectId: string;
  userId: string;
  body: string;
  overlay: Record<string, unknown>;
  createdAt: string;
  handle?: string | null;
  displayName?: string | null;
};

export type VaultCollaboratorFace = {
  userId: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
};

/** Bump share_count for a public/unlisted vault. */
export async function bumpProjectShareCount(projectId: string): Promise<number> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Service role required");

  const { data: rpc, error: rpcErr } = await admin.rpc("increment_project_share_count", {
    pid: projectId,
  });
  if (!rpcErr && typeof rpc === "number") return rpc;
  if (!rpcErr && rpc != null) return Number(rpc) || 0;

  const { data, error } = await admin
    .from("projects")
    .select("share_count, visibility")
    .eq("id", projectId)
    .maybeSingle();
  if (error || !data) throw new Error(error?.message || "Vault not found");
  const vis = String((data as { visibility?: string }).visibility || "");
  if (vis !== "public" && vis !== "unlisted") return 0;
  const next = Math.max(0, Number((data as { share_count?: number }).share_count || 0)) + 1;
  const { error: upErr } = await admin
    .from("projects")
    .update({ share_count: next })
    .eq("id", projectId);
  if (upErr) throw new Error(upErr.message);
  return next;
}

/** Post a Trace comment on a vault (optionally with overlay JSON). */
export async function createProjectVaultTrace(input: {
  projectId: string;
  userId: string;
  body: string;
  overlay?: Record<string, unknown>;
}): Promise<VaultTraceRow> {
  const body = String(input.body || "").trim().slice(0, 2000);
  if (!body) throw new Error("Trace body required");

  const admin = createSupabaseServiceRoleClient();
  const client = admin ?? (await createSupabaseServerClient());

  const { data: proj, error: pErr } = await client
    .from("projects")
    .select("id, visibility, owner_id")
    .eq("id", input.projectId)
    .maybeSingle();
  if (pErr || !proj) throw new Error(pErr?.message || "Vault not found");
  const row = proj as { id: string; visibility: string; owner_id: string };
  const allowed =
    row.owner_id === input.userId ||
    row.visibility === "public" ||
    row.visibility === "unlisted";
  if (!allowed) throw new Error("Cannot trace this vault");

  const { data, error } = await client
    .from("project_vault_traces")
    .insert({
      project_id: input.projectId,
      user_id: input.userId,
      body,
      overlay: input.overlay && typeof input.overlay === "object" ? input.overlay : {},
    })
    .select("id, project_id, user_id, body, overlay, created_at")
    .single();
  if (error || !data) throw new Error(error?.message || "Could not save trace");

  const d = data as Record<string, unknown>;
  return {
    id: String(d.id),
    projectId: String(d.project_id),
    userId: String(d.user_id),
    body: String(d.body),
    overlay: (d.overlay && typeof d.overlay === "object" ? d.overlay : {}) as Record<
      string,
      unknown
    >,
    createdAt: String(d.created_at),
  };
}

/** Recent traces for a vault (newest first). */
export async function listProjectVaultTraces(
  projectId: string,
  limit = 24,
): Promise<VaultTraceRow[]> {
  const admin = createSupabaseServiceRoleClient();
  const client = admin ?? (await createSupabaseServerClient());
  const take = Math.min(Math.max(limit, 1), 60);

  const { data, error } = await client
    .from("project_vault_traces")
    .select("id, project_id, user_id, body, overlay, created_at")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(take);
  if (error) {
    if (/project_vault_traces|schema cache|does not exist/i.test(error.message)) return [];
    throw new Error(error.message);
  }

  const rows = (data ?? []) as Record<string, unknown>[];
  const userIds = [...new Set(rows.map((r) => String(r.user_id)))];
  const handleById = new Map<string, { handle: string; displayName: string }>();
  if (userIds.length > 0) {
    const { data: profiles } = await client
      .from("profiles")
      .select("user_id, handle, display_name")
      .in("user_id", userIds);
    for (const p of profiles ?? []) {
      const pr = p as { user_id: string; handle?: string; display_name?: string };
      handleById.set(String(pr.user_id), {
        handle: String(pr.handle || "").replace(/^@/, ""),
        displayName: String(pr.display_name || pr.handle || ""),
      });
    }
  }

  return rows.map((d) => {
    const uid = String(d.user_id);
    const profile = handleById.get(uid);
    return {
      id: String(d.id),
      projectId: String(d.project_id),
      userId: uid,
      body: String(d.body),
      overlay: (d.overlay && typeof d.overlay === "object" ? d.overlay : {}) as Record<
        string,
        unknown
      >,
      createdAt: String(d.created_at),
      handle: profile?.handle ?? null,
      displayName: profile?.displayName ?? null,
    };
  });
}

/** Collaborator faces for public vault "world" chips (owner excluded). */
export async function listPublicVaultCollaborators(
  projectIds: string[],
): Promise<Map<string, VaultCollaboratorFace[]>> {
  const out = new Map<string, VaultCollaboratorFace[]>();
  const ids = [...new Set(projectIds.map((id) => String(id || "").trim()).filter(Boolean))];
  if (ids.length === 0) return out;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return out;

  const { data: collabRows, error } = await admin
    .from("project_collaborators")
    .select("project_id, user_id")
    .in("project_id", ids)
    .limit(200);
  if (error || !collabRows?.length) return out;

  const userIds = [
    ...new Set(
      (collabRows as { user_id: string }[]).map((r) => String(r.user_id)).filter(Boolean),
    ),
  ];
  const { data: profiles } = await admin
    .from("profiles")
    .select("user_id, handle, display_name, avatar_url")
    .in("user_id", userIds);

  const byUser = new Map<string, VaultCollaboratorFace>();
  for (const p of profiles ?? []) {
    const pr = p as {
      user_id: string;
      handle?: string;
      display_name?: string;
      avatar_url?: string | null;
    };
    const handle = String(pr.handle || "").replace(/^@/, "");
    if (!handle) continue;
    byUser.set(String(pr.user_id), {
      userId: String(pr.user_id),
      handle,
      displayName: String(pr.display_name || handle),
      avatarUrl: pr.avatar_url != null ? String(pr.avatar_url) : null,
    });
  }

  for (const row of collabRows as { project_id: string; user_id: string }[]) {
    const pid = String(row.project_id);
    const face = byUser.get(String(row.user_id));
    if (!face) continue;
    const list = out.get(pid) ?? [];
    if (list.some((f) => f.userId === face.userId)) continue;
    if (list.length >= 6) continue;
    list.push(face);
    out.set(pid, list);
  }
  return out;
}
