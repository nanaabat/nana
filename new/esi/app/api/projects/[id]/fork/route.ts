import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createProjectFork } from "@/lib/db/projects";
import {
  isProjectsSchemaRelatedError,
  projectsSchemaErrorUserMessage,
} from "@/lib/utils/db-setup";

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

  let body: { title?: string; description?: string; visibility?: string };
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

  try {
    const result = await createProjectFork(user, id, {
      title: body.title ?? "",
      description: body.description,
      visibility: visibility as "private" | "unlisted" | "public" | undefined,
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
    return NextResponse.json({ project: result.project });
  } catch (e) {
    const raw = e instanceof Error ? e.message : "Failed to create fork";
    const message = isProjectsSchemaRelatedError(raw)
      ? projectsSchemaErrorUserMessage("refresh")
      : raw;
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
