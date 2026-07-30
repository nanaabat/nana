import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { listForkableProjectsForUser } from "@/lib/db/projects";
import {
  isProjectsSchemaRelatedError,
  projectsSchemaErrorUserMessage,
} from "@/lib/utils/db-setup";

/** Public + unlisted vaults, own vaults, and private vaults where the caller is a collaborator. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const projects = await listForkableProjectsForUser(user.id);
    return NextResponse.json({ projects });
  } catch (e) {
    const raw = e instanceof Error ? e.message : "Failed to list forkable vaults";
    const message = isProjectsSchemaRelatedError(raw)
      ? projectsSchemaErrorUserMessage("refresh")
      : raw;
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
