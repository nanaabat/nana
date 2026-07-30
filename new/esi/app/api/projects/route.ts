import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import {
  createProject,
  listAccessibleProjectsForUser,
  DESCRIPTION_MAX_WORDS,
} from "@/lib/db/projects";
import {
  isProjectsSchemaRelatedError,
  projectsSchemaErrorUserMessage,
} from "@/lib/utils/db-setup";
import { countWords } from "@/lib/utils/text";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  const authHeader = request.headers.get("authorization");
  console.log(`[API /projects GET] authHeader: ${authHeader ? "Bearer ***" : "none"}, user.id: ${user?.id ?? "null"}, user.email: ${user?.email ?? "null"}`);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const projects = await listAccessibleProjectsForUser(user.id);
    console.log(`[API /projects GET] Found ${projects.length} accessible projects for user ${user.id}`);
    return NextResponse.json(projects);
  } catch (e) {
    const raw = e instanceof Error ? e.message : "Failed to list projects";
    const message = isProjectsSchemaRelatedError(raw)
      ? projectsSchemaErrorUserMessage("refresh")
      : raw;
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: {
    title?: string;
    description?: string;
    visibility?: "private" | "unlisted" | "public";
    license?: string | null;
    readme?: string | null;
    template_key?: string | null;
    slug?: string | null;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const title = body.title?.trim();
  if (!title || title.length < 2) {
    return NextResponse.json(
      { error: "Project name is required and must be at least 2 characters" },
      { status: 400 }
    );
  }

  const desc = body.description?.trim() ?? "";
  if (desc && countWords(desc) > DESCRIPTION_MAX_WORDS) {
    return NextResponse.json(
      { error: `Description must be ${DESCRIPTION_MAX_WORDS} words or fewer` },
      { status: 400 }
    );
  }

  const visibility = body.visibility ?? "private";
  if (!["private", "unlisted", "public"].includes(visibility)) {
    return NextResponse.json({ error: "Invalid visibility" }, { status: 400 });
  }

  try {
    const result = await createProject(user, {
      title,
      description: desc || undefined,
      visibility,
      license: body.license ?? null,
      readme: body.readme ?? null,
      template_key: body.template_key ?? null,
      slugOverride: body.slug ?? null,
    });

    if ("limitReached" in result && result.limitReached) {
      return NextResponse.json(
        {
          error: "Project limit reached for your plan. Open one below or upgrade to add more.",
          existing: result.existing,
        },
        { status: 403 }
      );
    }

    const project = "project" in result ? result.project : null;
    if (!project) {
      return NextResponse.json({ error: "Failed to create project" }, { status: 500 });
    }
    return NextResponse.json({ project });
  } catch (e) {
    const raw = e instanceof Error ? e.message : "Failed to create project";
    const message = isProjectsSchemaRelatedError(raw)
      ? projectsSchemaErrorUserMessage("try again")
      : raw;
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
