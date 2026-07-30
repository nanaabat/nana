import { after, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createProjectFork, loadForkParentProject } from "@/lib/db/projects";
import { oooConfigForProject } from "@/lib/ooo/chronicle-identity";
import { env } from "@/config/env";
import {
  isProjectsSchemaRelatedError,
  projectsSchemaErrorUserMessage,
} from "@/lib/utils/db-setup";
import { notifyEngagementRecipient } from "@/lib/social/engagement-notify";
import type { ForkHostPackageInput } from "@/lib/ooo/fork-package";

export const maxDuration = 60;

export async function POST(
  request: Request,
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

  let body: {
    title?: string;
    description?: string;
    visibility?: string;
    at_state_id?: string;
    at_event_id?: string;
    copy_scope?: string;
    license_accepted?: boolean;
    host_package?: ForkHostPackageInput;
    child_vault_id?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const visibility = body.visibility;
  if (
    visibility != null &&
    visibility !== "private" &&
    visibility !== "unlisted" &&
    visibility !== "public"
  ) {
    return NextResponse.json({ error: "Invalid visibility" }, { status: 400 });
  }

  if (
    body.copy_scope != null &&
    body.copy_scope !== "to_point" &&
    body.copy_scope !== "head"
  ) {
    return NextResponse.json({ error: "Invalid copy_scope" }, { status: 400 });
  }

  try {
    const result = await createProjectFork(user, id, {
      title: body.title ?? "",
      description: body.description,
      visibility: visibility as "private" | "unlisted" | "public" | undefined,
      copyScope: body.copy_scope as "to_point" | "head" | undefined,
      atStateId: body.at_state_id,
      atEventId: body.at_event_id,
      licenseAccepted: Boolean(body.license_accepted),
      hostPackage: body.host_package ?? null,
      childVaultId: body.child_vault_id ?? null,
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    if ("limitReached" in result) {
      return NextResponse.json(
        { error: "Vault limit reached for your plan", existing: result.existing },
        { status: 403 }
      );
    }

    after(async () => {
      try {
        const parent = await loadForkParentProject(id);
        if (!parent?.owner_id) return;
        await notifyEngagementRecipient({
          recipientId: parent.owner_id,
          actorId: user.id,
          kind: "fork",
          targetId: id,
          targetKind: "project",
        });
      } catch (err) {
        console.error("[fork] notify failed", err);
      }
    });

    const ooo_config = oooConfigForProject({
      projectId: result.project.id,
      title: result.project.title,
      slug: result.project.slug,
      webOrigin: env.NEXT_PUBLIC_APP_URL,
    });

    return NextResponse.json({
      project: result.project,
      fork: result.fork,
      ooo_config,
      notifications_queued: true,
    });
  } catch (e) {
    const raw = e instanceof Error ? e.message : "Failed to create fork";
    const message = isProjectsSchemaRelatedError(raw)
      ? projectsSchemaErrorUserMessage("refresh")
      : raw;
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
