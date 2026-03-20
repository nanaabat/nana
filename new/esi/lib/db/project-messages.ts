import { createSupabaseServerClient } from "@/lib/db/server";
import { getProjectById } from "@/lib/db/projects";
import type { ProjectMessage } from "@/types/project-message";
import type { User } from "@supabase/supabase-js";

const PROJECT_MESSAGE_SELECT =
  "id, project_id, owner_id, author_id, author_display_name, body, created_at, updated_at";

function normalizeProjectMessageRow(row: Record<string, unknown>): ProjectMessage {
  return {
    id: String(row.id),
    project_id: String(row.project_id),
    owner_id: String(row.owner_id),
    author_id: String(row.author_id),
    author_display_name: String(row.author_display_name ?? ""),
    body: String(row.body ?? ""),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function displayNameForUser(user: User) {
  const metadata = user.user_metadata as Record<string, unknown> | undefined;
  return (
    (typeof metadata?.name === "string" && metadata.name) ||
    (typeof metadata?.full_name === "string" && metadata.full_name) ||
    user.email ||
    "Account"
  );
}

export async function listProjectMessages(projectId: string, ownerId: string): Promise<ProjectMessage[]> {
  const project = await getProjectById(projectId, ownerId);
  if (!project) {
    throw new Error("Project not found");
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("project_messages")
    .select(PROJECT_MESSAGE_SELECT)
    .eq("project_id", projectId)
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    throw new Error(`Failed to list project messages: ${error.message}`);
  }

  return ((data ?? []) as Record<string, unknown>[]).map(normalizeProjectMessageRow);
}

export async function createProjectMessage(
  projectId: string,
  user: User,
  input: { body: string }
): Promise<ProjectMessage> {
  const project = await getProjectById(projectId, user.id);
  if (!project) {
    throw new Error("Project not found");
  }

  const body = input.body.trim();
  if (!body) {
    throw new Error("Message body is required");
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("project_messages")
    .insert({
      project_id: projectId,
      owner_id: user.id,
      author_id: user.id,
      author_display_name: displayNameForUser(user),
      body,
    })
    .select(PROJECT_MESSAGE_SELECT)
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to create project message");
  }

  return normalizeProjectMessageRow(data as Record<string, unknown>);
}
