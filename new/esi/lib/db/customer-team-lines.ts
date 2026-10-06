import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { findCustomerTeamForUser } from "@/lib/db/customer-teams";
import { linePreviewBody } from "@/lib/chat/line-privacy";
import {
  classifyChainFolder,
  studioChainThreadId,
  type ChainInboxFolder,
} from "@/lib/projects/line-inbox";
import { assertTeamLine, assertTeamSubline } from "@/lib/teams/customer-team";

export type StudioChainSummary = {
  id: string;
  kind: "studio";
  folder: ChainInboxFolder;
  memberStatus: "accepted";
  isCreator: boolean;
  pinnedToPrimary: boolean;
  peerHandle: string;
  peerDisplayName: string;
  updatedAt: string;
  lastBody?: string;
  lastAt?: string;
};

export type StudioLineMessage = {
  id: string;
  senderId: string;
  body: string;
  createdAt: string;
};

function missing(message: string): boolean {
  return /customer_team_line|does not exist|relation|schema cache/i.test(message);
}

export async function userHasCustomerTeamLine(userId: string): Promise<boolean> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return false;
  const { data, error } = await admin
    .from("customer_team_members")
    .select("id")
    .eq("user_id", userId)
    .eq("status", "active")
    .limit(1)
    .maybeSingle();
  if (error) return false;
  return Boolean(data);
}

export async function listStudioChainSummariesForUser(userId: string): Promise<StudioChainSummary[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data: membership, error } = await admin
    .from("customer_team_members")
    .select("team_id")
    .eq("user_id", userId)
    .eq("status", "active")
    .limit(1)
    .maybeSingle();
  if (error || !membership) return [];
  const teamId = String((membership as { team_id: string }).team_id);
  const { data: lines, error: lineError } = await admin
    .from("customer_team_lines")
    .select("id, name, slug, created_at")
    .eq("team_id", teamId)
    .order("created_at", { ascending: true });
  if (lineError) {
    if (missing(lineError.message)) return [];
    throw new Error(lineError.message);
  }
  const folder = classifyChainFolder({ kind: "studio", memberStatus: "accepted" });
  const rows: StudioChainSummary[] = [];
  for (const line of (lines ?? []) as { id: string; name: string; slug: string; created_at: string }[]) {
    let lastBody: string | undefined;
    let lastAt: string | undefined;
    const { data: last } = await admin
      .from("customer_team_line_messages")
      .select("body, created_at")
      .eq("line_id", line.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (last) {
      lastBody = linePreviewBody(String((last as { body: string }).body || ""));
      lastAt = String((last as { created_at: string }).created_at || "");
    }
    rows.push({
      id: studioChainThreadId(line.id),
      kind: "studio",
      folder,
      memberStatus: "accepted",
      isCreator: false,
      pinnedToPrimary: false,
      peerHandle: line.slug,
      peerDisplayName: line.name,
      updatedAt: lastAt || line.created_at,
      lastBody,
      lastAt,
    });
  }
  return rows;
}

async function assertActiveOnLine(userId: string, email: string, lineId: string): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Team storage is not configured.");
  const { data: line, error } = await admin
    .from("customer_team_lines")
    .select("id, team_id")
    .eq("id", lineId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!line) throw new Error("That subline is not open.");
  const teamId = String((line as { team_id: string }).team_id);
  const byUser = await admin
    .from("customer_team_members")
    .select("status")
    .eq("team_id", teamId)
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();
  if (byUser.error) throw new Error(byUser.error.message);
  let status = String((byUser.data as { status?: string } | null)?.status || "");
  if (!status && email) {
    const byEmail = await admin
      .from("customer_team_members")
      .select("status")
      .eq("team_id", teamId)
      .eq("email", email)
      .limit(1)
      .maybeSingle();
    if (byEmail.error) throw new Error(byEmail.error.message);
    status = String((byEmail.data as { status?: string } | null)?.status || "");
  }
  if (status !== "active") throw new Error("Accept the seat before posting on Team Line.");
}

export async function listStudioLineMessages(input: {
  userId: string;
  email: string;
  lineId: string;
}): Promise<StudioLineMessage[]> {
  const email = input.email.trim().toLowerCase();
  await assertActiveOnLine(input.userId, email, input.lineId);
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Team storage is not configured.");
  const { data, error } = await admin
    .from("customer_team_line_messages")
    .select("id, author_id, body, created_at")
    .eq("line_id", input.lineId)
    .order("created_at", { ascending: true })
    .limit(200);
  if (error) throw new Error(error.message);
  return ((data ?? []) as { id: string; author_id: string; body: string; created_at: string }[]).map((row) => ({
    id: row.id,
    senderId: row.author_id,
    body: row.body,
    createdAt: row.created_at,
  }));
}

export async function sendStudioLineMessage(input: {
  userId: string;
  email: string;
  lineId: string;
  body: string;
}): Promise<StudioLineMessage> {
  const email = input.email.trim().toLowerCase();
  await assertActiveOnLine(input.userId, email, input.lineId);
  const gate = assertTeamLine({ status: "active", body: input.body });
  if (!gate.ok) throw new Error(gate.message);
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Team storage is not configured.");
  const { data, error } = await admin
    .from("customer_team_line_messages")
    .insert({ line_id: input.lineId, author_id: input.userId, body: gate.body })
    .select("id, author_id, body, created_at")
    .single();
  if (error) throw new Error(error.message);
  const row = data as { id: string; author_id: string; body: string; created_at: string };
  return { id: row.id, senderId: row.author_id, body: row.body, createdAt: row.created_at };
}

export async function createStudioSubline(input: {
  userId: string;
  email: string;
  name: string;
}): Promise<{ threadId: string; lineId: string }> {
  const team = await findCustomerTeamForUser(input);
  if (!team) throw new Error("Create a team first.");
  const gate = assertTeamSubline({
    actorRole: team.role,
    name: input.name,
    existingSlugs: team.lines.map((line) => line.slug),
  });
  if (!gate.ok) throw new Error(gate.message);
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Team storage is not configured.");
  const { data, error } = await admin
    .from("customer_team_lines")
    .insert({
      team_id: team.id,
      slug: gate.slug,
      name: gate.name,
      created_by: input.userId,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  const lineId = String((data as { id: string }).id);
  return { threadId: studioChainThreadId(lineId), lineId };
}
