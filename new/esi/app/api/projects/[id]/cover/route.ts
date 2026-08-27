import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import { getCurrentUser } from "@/lib/auth/session";
import { canChangeVaultSettings, getProjectRole } from "@/lib/db/project-access";
import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { missingSchemaColumn } from "@/lib/db/schema-compat";
import { readMomentMediaInput } from "@/lib/media/moment-media-from-form";
import { resolveVaultDisplayMedia } from "@/lib/morpho/vault-display-media";

export const maxDuration = 60;

type CoverKind = "photo" | "video";

function parseCoverKind(raw: unknown): CoverKind | null {
  if (raw === "video") return "video";
  if (raw === "photo" || raw === "image") return "photo";
  return null;
}

async function requireOwner(projectId: string, userId: string) {
  const role = await getProjectRole(projectId, userId);
  if (!canChangeVaultSettings(role)) {
    return { error: NextResponse.json({ error: "Only owners can set vault cover." }, { status: 403 }) };
  }
  return { error: null };
}

/** Owner sets / clears manual vault cover (upload or reuse a published moment). */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const originBlock = assertSameOrigin(request);
  if (originBlock) return originBlock;

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: projectId } = await params;
  if (!projectId) {
    return NextResponse.json({ error: "Project ID required" }, { status: 400 });
  }

  const gate = await requireOwner(projectId, user.id);
  if (gate.error) return gate.error;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart form data." }, { status: 400 });
  }

  const momentIdRaw = form.get("momentId");
  const momentId = typeof momentIdRaw === "string" ? momentIdRaw.trim() : "";

  let coverMediaUrl: string | null = null;
  let coverMediaKind: CoverKind | null = null;
  let coverFromMomentId: string | null = null;

  if (momentId) {
    const admin = createSupabaseServiceRoleClient();
    if (!admin) {
      return NextResponse.json({ error: "Service unavailable." }, { status: 503 });
    }
    const { data: moment, error: momentErr } = await admin
      .from("esi_profile_moments")
      .select("id, user_id, project_id, media_url, media_kind, visibility, archived_at")
      .eq("id", momentId)
      .maybeSingle();
    if (momentErr || !moment) {
      return NextResponse.json({ error: "Moment not found." }, { status: 404 });
    }
    if (String(moment.user_id) !== user.id) {
      return NextResponse.json({ error: "You can only reuse your own posts." }, { status: 403 });
    }
    if (moment.archived_at) {
      return NextResponse.json({ error: "That post is archived." }, { status: 400 });
    }
    const linkedProject = moment.project_id != null ? String(moment.project_id) : "";
    if (linkedProject && linkedProject !== projectId) {
      return NextResponse.json(
        { error: "That post is linked to a different vault." },
        { status: 400 },
      );
    }

    const resolved = resolveVaultDisplayMedia({
      linkedMoment: {
        id: String(moment.id),
        mediaUrl: moment.media_url != null ? String(moment.media_url) : null,
        mediaKind: parseCoverKind(moment.media_kind),
      },
    });
    if (!resolved.url) {
      return NextResponse.json({ error: "That post has no media to use as cover." }, { status: 400 });
    }
    coverMediaUrl = resolved.url;
    coverMediaKind = resolved.kind === "video" ? "video" : "photo";
    coverFromMomentId = String(moment.id);
  } else {
    const ingested = await readMomentMediaInput({
      form,
      fileKey: "file",
      refKey: "mediaRef",
      kindKey: "mediaKind",
      userId: user.id,
      momentId: `vault-cover-${projectId}`,
    });
    if (!ingested) {
      return NextResponse.json(
        { error: "Provide a photo/video file, mediaRef, or momentId." },
        { status: 400 },
      );
    }
    coverMediaUrl = ingested.mediaUrl;
    coverMediaKind = ingested.mediaKind;
    coverFromMomentId = null;
  }

  const supabase = await createSupabaseServerClient();
  const update = {
    cover_media_url: coverMediaUrl,
    cover_media_kind: coverMediaKind,
    cover_from_moment_id: coverFromMomentId,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await supabase
    .from("projects")
    .update(update)
    .eq("id", projectId)
    .eq("owner_id", user.id)
    .select("id, cover_media_url, cover_media_kind, cover_from_moment_id")
    .maybeSingle();

  if (error) {
    if (missingSchemaColumn(error.message, "cover_media_url")) {
      return NextResponse.json(
        { error: "Vault cover columns are not migrated yet." },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Only owners can set vault cover." }, { status: 403 });
  }

  return NextResponse.json({
    ok: true,
    project: {
      id: String(data.id),
      coverMediaUrl: data.cover_media_url != null ? String(data.cover_media_url) : null,
      coverMediaKind: parseCoverKind(data.cover_media_kind),
      coverFromMomentId:
        data.cover_from_moment_id != null ? String(data.cover_from_moment_id) : null,
      displayMediaUrl: coverMediaUrl,
      displayMediaKind: coverMediaKind,
      displayMediaSource: "cover" as const,
    },
  });
}

/** Clear manual vault cover (linked-moment fallback may still show). */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const originBlock = assertSameOrigin(request);
  if (originBlock) return originBlock;

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: projectId } = await params;
  if (!projectId) {
    return NextResponse.json({ error: "Project ID required" }, { status: 400 });
  }

  const gate = await requireOwner(projectId, user.id);
  if (gate.error) return gate.error;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("projects")
    .update({
      cover_media_url: null,
      cover_media_kind: null,
      cover_from_moment_id: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", projectId)
    .eq("owner_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    if (missingSchemaColumn(error.message, "cover_media_url")) {
      return NextResponse.json(
        { error: "Vault cover columns are not migrated yet." },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Only owners can clear vault cover." }, { status: 403 });
  }

  return NextResponse.json({ ok: true });
}
