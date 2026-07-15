import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/server";
import { getProjectRole } from "@/lib/db/project-access";
import {
  licenseRequiresForkAccept,
  licenseSnapshotFromKey,
} from "@/lib/ooo/fork-package";

/** Fork gate preview: license accept + never-hollow hints. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Project ID required" }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: parent, error } = await supabase
    .from("projects")
    .select("id, owner_id, visibility, title, license")
    .eq("id", id)
    .maybeSingle();
  if (error || !parent) {
    return NextResponse.json({ error: "Vault not found" }, { status: 404 });
  }

  const row = parent as {
    id: string;
    owner_id: string;
    visibility: string;
    title: string;
    license: string | null;
  };

  const role = await getProjectRole(id, user.id);
  const isOwner = row.owner_id === user.id;
  const canFork =
    isOwner ||
    row.visibility === "public" ||
    row.visibility === "unlisted" ||
    role !== "none";
  if (!canFork) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const foreign = !isOwner;
  const requiresAccept = foreign && licenseRequiresForkAccept(row.license);
  const snap = licenseSnapshotFromKey(row.license);

  return NextResponse.json({
    project_id: row.id,
    title: row.title,
    license: row.license,
    license_title: snap?.title ?? null,
    is_foreign: foreign,
    license_requires_accept: requiresAccept,
    can_fork: true,
  });
}
