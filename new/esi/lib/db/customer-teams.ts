import { freshCompanySsoIssuers } from "@/lib/db/company-sso";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { upsertProjectCollaborator } from "@/lib/db/vault-collaborator-invites";
import { studioChainThreadId } from "@/lib/projects/line-inbox";
import {
  assertCanJoinTeam,
  assertCompanyDomain,
  assertCompanySignIn,
  assertEnterprisePool,
  uniqueReservedEmails,
  type MembershipRef,
} from "@/lib/teams/enterprise";
import {
  assertCanAccept,
  assertCanInvite,
  assertCanLeaveTeam,
  assertCanRemoveSeat,
  assertCanSetSeats,
  assertCanTransferTeam,
  assertTeamCreate,
  teamSlug,
  type TeamMemberRef,
  type TeamMemberStatus,
  type TeamRole,
} from "@/lib/teams/customer-team";

export type CustomerTeamMember = TeamMemberRef & {
  id: string;
  userId: string | null;
};

export type CustomerTeamVault = {
  id: string;
  title: string;
  teamId: string | null;
};

export type CustomerTeamSubline = {
  id: string;
  name: string;
  slug: string;
  threadId: string;
};

export type CustomerTeamView = {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  seatCount: number;
  enterpriseId: string | null;
  stripeSubscriptionId: string | null;
  role: TeamRole;
  youStatus: TeamMemberStatus;
  members: CustomerTeamMember[];
  vaults: CustomerTeamVault[];
  lines: CustomerTeamSubline[];
};

type MemberRow = {
  id: string;
  team_id: string;
  user_id: string | null;
  email: string;
  role: string;
  status: string;
};

type TeamRow = {
  id: string;
  name: string;
  slug: string;
  owner_id: string;
  seat_count: number;
  enterprise_id?: string | null;
  stripe_subscription_id?: string | null;
};

function missing(message: string): boolean {
  return /customer_teams|customer_team_|does not exist|relation|schema cache/i.test(message);
}

function mapMember(row: MemberRow): CustomerTeamMember {
  const role: TeamRole = row.role === "owner" ? "owner" : "member";
  const status: TeamMemberStatus = row.status === "invited" ? "invited" : "active";
  return {
    id: row.id,
    userId: row.user_id,
    email: row.email.trim().toLowerCase(),
    role,
    status,
  };
}

async function loadTeam(teamId: string, viewerEmailRaw: string, viewerId: string): Promise<CustomerTeamView | null> {
  const viewerEmail = viewerEmailRaw.trim().toLowerCase();
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data: team, error } = await admin
    .from("customer_teams")
    .select("id, name, slug, owner_id, seat_count, enterprise_id, stripe_subscription_id")
    .eq("id", teamId)
    .maybeSingle();
  if (error) {
    if (missing(error.message)) throw new Error("Team storage is not ready. Apply the customer teams migration.");
    throw new Error(error.message);
  }
  if (!team) return null;
  const row = team as TeamRow;
  const { data: memberRows, error: memberError } = await admin
    .from("customer_team_members")
    .select("id, team_id, user_id, email, role, status")
    .eq("team_id", teamId)
    .order("created_at", { ascending: true });
  if (memberError) throw new Error(memberError.message);
  const members = ((memberRows ?? []) as MemberRow[]).map(mapMember);
  const mine = members.find(
    (member) => member.userId === viewerId || member.email === viewerEmail,
  );
  let companyAdmin = false;
  if (!mine && row.owner_id !== viewerId) {
    if (!row.enterprise_id) return null;
    const { data: adminRow } = await admin
      .from("customer_enterprise_members")
      .select("id")
      .eq("enterprise_id", row.enterprise_id)
      .eq("user_id", viewerId)
      .limit(1)
      .maybeSingle();
    if (!adminRow) return null;
    companyAdmin = true;
  }
  const seated = mine?.status === "active" || row.owner_id === viewerId || companyAdmin;

  const { data: vaultRows, error: vaultError } = await admin
    .from("projects")
    .select("id, title, team_id")
    .or(`team_id.eq.${teamId},owner_id.eq.${viewerId}`)
    .order("updated_at", { ascending: false })
    .limit(40);
  if (vaultError && !/team_id|column/i.test(vaultError.message)) throw new Error(vaultError.message);
  const vaults = ((vaultRows ?? []) as { id: string; title: string; team_id: string | null }[]).map((vault) => ({
    id: vault.id,
    title: vault.title || "Vault",
    teamId: vault.team_id,
  }));

  const { data: lineRows, error: lineError } = await admin
    .from("customer_team_lines")
    .select("id, name, slug")
    .eq("team_id", teamId)
    .order("created_at", { ascending: true });
  if (lineError && !missing(lineError.message)) throw new Error(lineError.message);
  const lines = ((lineRows ?? []) as { id: string; name: string; slug: string }[]).map((line) => ({
    id: line.id,
    name: line.name,
    slug: line.slug,
    threadId: studioChainThreadId(line.id),
  }));

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    ownerId: row.owner_id,
    seatCount: row.seat_count,
    enterpriseId: row.enterprise_id ?? null,
    stripeSubscriptionId: row.stripe_subscription_id ?? null,
    role: mine?.role ?? (row.owner_id === viewerId ? "owner" : "member"),
    youStatus: mine?.status ?? "active",
    members: seated ? members : members.filter((member) => member.userId === viewerId || member.email === viewerEmail),
    vaults: seated ? vaults : [],
    lines: seated ? lines : [],
  };
}

export async function listCustomerTeamsForUser(input: {
  userId: string;
  email: string;
}): Promise<CustomerTeamView[]> {
  const refs = await listMembershipRefs(input);
  const views: CustomerTeamView[] = [];
  for (const ref of refs) {
    const view = await loadTeam(ref.teamId, input.email, input.userId);
    if (view) views.push(view);
  }
  return views;
}

export async function findCustomerTeamForUser(input: {
  userId: string;
  email: string;
}): Promise<CustomerTeamView | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Team storage is not configured.");
  const email = input.email.trim().toLowerCase();
  const byUser = await admin
    .from("customer_team_members")
    .select("team_id")
    .eq("user_id", input.userId)
    .limit(1)
    .maybeSingle();
  if (byUser.error) {
    if (missing(byUser.error.message)) throw new Error("Team storage is not ready. Apply the customer teams migration.");
    throw new Error(byUser.error.message);
  }
  let teamId = (byUser.data as { team_id?: string } | null)?.team_id ?? null;
  if (!teamId && email) {
    const byEmail = await admin
      .from("customer_team_members")
      .select("team_id")
      .eq("email", email)
      .limit(1)
      .maybeSingle();
    if (byEmail.error) throw new Error(byEmail.error.message);
    teamId = (byEmail.data as { team_id?: string } | null)?.team_id ?? null;
  }
  if (!teamId) return null;
  return loadTeam(teamId, email, input.userId);
}

export async function listMembershipRefs(input: { userId: string; email: string }): Promise<MembershipRef[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const email = input.email.trim().toLowerCase();
  const byUser = await admin.from("customer_team_members").select("team_id").eq("user_id", input.userId).limit(40);
  if (byUser.error) return [];
  const byEmail = email
    ? await admin.from("customer_team_members").select("team_id").eq("email", email).limit(40)
    : { data: [] as { team_id: string }[] };
  const teamIds = [
    ...new Set(
      [...((byUser.data ?? []) as { team_id: string }[]), ...((byEmail.data ?? []) as { team_id: string }[])].map(
        (row) => row.team_id,
      ),
    ),
  ];
  if (!teamIds.length) return [];
  const { data: teams } = await admin.from("customer_teams").select("id, enterprise_id").in("id", teamIds);
  return ((teams ?? []) as { id: string; enterprise_id: string | null }[]).map((team) => ({
    teamId: team.id,
    enterpriseId: team.enterprise_id,
  }));
}

export async function createCustomerTeam(input: {
  userId: string;
  email: string;
  name: string;
  seatCount: number;
  enterpriseId?: string | null;
  stripeSubscriptionId?: string | null;
}): Promise<CustomerTeamView> {
  const existing = await listMembershipRefs(input);
  const join = assertCanJoinTeam({
    existing,
    targetTeamId: "new",
    targetEnterpriseId: input.enterpriseId ?? null,
  });
  if (!join.ok) throw new Error(join.message);
  const created = assertTeamCreate(input);
  if (!created.ok) throw new Error(created.message);
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Team storage is not configured.");
  const email = input.email.trim().toLowerCase();
  let slug = teamSlug(created.name);
  for (let n = 2; n < 20; n += 1) {
    const { data: clash } = await admin.from("customer_teams").select("id").eq("slug", slug).maybeSingle();
    if (!clash) break;
    slug = `${teamSlug(created.name).slice(0, 40)}-${n}`;
  }
  const { data, error } = await admin
    .from("customer_teams")
    .insert({
      name: created.name,
      slug,
      owner_id: input.userId,
      seat_count: created.seatCount,
      enterprise_id: input.enterpriseId ?? null,
      stripe_subscription_id: input.stripeSubscriptionId ?? null,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  const teamId = String((data as { id: string }).id);
  const { error: memberError } = await admin.from("customer_team_members").insert({
    team_id: teamId,
    user_id: input.userId,
    email,
    role: "owner",
    status: "active",
  });
  if (memberError) throw new Error(memberError.message);
  const { error: lineError } = await admin.from("customer_team_lines").insert({
    team_id: teamId,
    slug: "general",
    name: "General",
    created_by: input.userId,
  });
  if (lineError) throw new Error(lineError.message);
  const view = await loadTeam(teamId, email, input.userId);
  if (!view) throw new Error("Team was created but could not be loaded.");
  return view;
}

export async function inviteCustomerTeamMember(input: {
  userId: string;
  email: string;
  inviteEmail: string;
  teamId?: string | null;
  actorRole?: string | null;
}): Promise<CustomerTeamView> {
  const team = input.teamId
    ? await loadTeam(input.teamId, input.email, input.userId)
    : await findCustomerTeamForUser({ userId: input.userId, email: input.email });
  if (!team) throw new Error("Create a team first.");
  const actorRole = input.actorRole === "billing" ? "billing" : team.role;
  if (input.teamId && actorRole !== "billing" && team.role !== "owner" && team.ownerId !== input.userId) {
    throw new Error("Only the team owner or the company billing admin can invite.");
  }
  const gate = assertCanInvite({
    actorRole,
    seatCount: team.seatCount,
    members: team.members,
    email: input.inviteEmail,
  });
  if (!gate.ok) throw new Error(gate.message);
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Team storage is not configured.");
  if (team.enterpriseId) {
    const { data: company, error: companyError } = await admin
      .from("customer_enterprises")
      .select("email_domain, seat_count")
      .eq("id", team.enterpriseId)
      .single();
    if (companyError) throw new Error(companyError.message);
    const domain = assertCompanyDomain(gate.email, String((company as { email_domain: string }).email_domain));
    if (!domain.ok) throw new Error(domain.message);
    const { data: companyTeams } = await admin.from("customer_teams").select("id").eq("enterprise_id", team.enterpriseId);
    const ids = ((companyTeams ?? []) as { id: string }[]).map((row) => row.id);
    const { data: people } = ids.length
      ? await admin.from("customer_team_members").select("email, status").in("team_id", ids)
      : { data: [] };
    const pool = assertEnterprisePool({
      reservedPeople: uniqueReservedEmails((people ?? []) as { email: string; status: string }[]),
      seatCount: Number((company as { seat_count: number }).seat_count),
    });
    if (!pool.ok) throw new Error(pool.message);
  }
  const { error } = await admin.from("customer_team_members").insert({
    team_id: team.id,
    email: gate.email,
    role: "member",
    status: "invited",
  });
  if (error) throw new Error(error.message);
  const next = await loadTeam(team.id, input.email.trim().toLowerCase(), input.userId);
  if (!next) throw new Error("Invite saved but the team could not be loaded.");
  return next;
}

export async function acceptCustomerTeamInvite(input: {
  userId: string;
  email: string;
  identityIssuers?: string[];
}): Promise<CustomerTeamView> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Team storage is not configured.");
  const email = input.email.trim().toLowerCase();
  const { data, error } = await admin
    .from("customer_team_members")
    .select("id, team_id, user_id, email, role, status")
    .eq("email", email)
    .eq("status", "invited")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const row = data as MemberRow | null;
  if (!row) throw new Error("No team invite for this email.");
  const { count, error: countError } = await admin
    .from("customer_team_members")
    .select("id", { count: "exact", head: true })
    .eq("team_id", row.team_id)
    .eq("status", "active");
  if (countError) throw new Error(countError.message);
  const { data: targetTeam, error: targetError } = await admin
    .from("customer_teams")
    .select("enterprise_id")
    .eq("id", row.team_id)
    .single();
  if (targetError) throw new Error(targetError.message);
  const targetEnterpriseId = (targetTeam as { enterprise_id: string | null }).enterprise_id;
  const join = assertCanJoinTeam({
    existing: await listMembershipRefs({ userId: input.userId, email }),
    targetTeamId: row.team_id,
    targetEnterpriseId,
  });
  if (!join.ok) throw new Error(join.message);
  if (targetEnterpriseId) {
    const { data: company, error: companyError } = await admin
      .from("customer_enterprises")
      .select("email_domain, sso_issuer")
      .eq("id", targetEnterpriseId)
      .single();
    if (companyError) throw new Error(companyError.message);
    const companyIssuers = await freshCompanySsoIssuers(input.userId);
    const signIn = assertCompanySignIn({
      email,
      domain: String((company as { email_domain: string }).email_domain),
      ssoIssuer: (company as { sso_issuer: string | null }).sso_issuer,
      identityIssuers: [...(input.identityIssuers ?? []), ...companyIssuers],
    });
    if (!signIn.ok) throw new Error(signIn.message);
  }
  const { data: team, error: teamError } = await admin
    .from("customer_teams")
    .select("seat_count, owner_id")
    .eq("id", row.team_id)
    .single();
  if (teamError) throw new Error(teamError.message);
  const teamRow = team as { seat_count: number; owner_id: string };
  const gate = assertCanAccept({
    status: row.status,
    inviteEmail: row.email,
    userEmail: email,
    active: count ?? 0,
    seatCount: Number(teamRow.seat_count),
  });
  if (!gate.ok) throw new Error(gate.message);
  const { error: updateError } = await admin
    .from("customer_team_members")
    .update({ status: "active", user_id: input.userId })
    .eq("id", row.id);
  if (updateError) throw new Error(updateError.message);
  await grantTeamVaults(row.team_id, input.userId, teamRow.owner_id);
  const view = await loadTeam(row.team_id, email, input.userId);
  if (!view) throw new Error("Seat accepted but the team could not be loaded.");
  return view;
}

export async function setCustomerTeamSeats(input: {
  userId: string;
  email: string;
  seatCount: number;
  teamId?: string | null;
  actorRole?: string | null;
}): Promise<CustomerTeamView> {
  const team = await teamForActor(input);
  const gate = assertCanSetSeats({
    actorRole: input.actorRole === "billing" ? "billing" : team.role,
    seatCount: input.seatCount,
    reserved: team.members.filter((member) => member.status === "active" || member.status === "invited").length,
  });
  if (!gate.ok) throw new Error(gate.message);
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Team storage is not configured.");
  const { error } = await admin.from("customer_teams").update({ seat_count: gate.seatCount }).eq("id", team.id);
  if (error) throw new Error(error.message);
  const next = await loadTeam(team.id, input.email.trim().toLowerCase(), input.userId);
  if (!next) throw new Error("Seats saved but the team could not be loaded.");
  return next;
}

async function grantTeamVaults(teamId: string, userId: string, invitedBy: string): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Team storage is not configured.");
  const { data, error } = await admin.from("projects").select("id").eq("team_id", teamId);
  if (error) {
    if (/team_id|column/i.test(error.message)) return;
    throw new Error(error.message);
  }
  for (const vault of (data ?? []) as { id: string }[]) {
    await upsertProjectCollaborator({
      projectId: vault.id,
      userId,
      role: "contributor",
      invitedBy,
    });
  }
}

export async function attachVaultToCustomerTeam(input: {
  userId: string;
  email: string;
  projectId: string;
}): Promise<CustomerTeamView> {
  const team = await findCustomerTeamForUser(input);
  if (!team) throw new Error("Create a team first.");
  if (team.role !== "owner") throw new Error("Only the team owner can attach a vault.");
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Team storage is not configured.");
  const { data, error } = await admin
    .from("projects")
    .select("id, owner_id")
    .eq("id", input.projectId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const project = data as { id: string; owner_id: string } | null;
  if (!project || project.owner_id !== input.userId) throw new Error("You can attach vaults you own.");
  const { error: updateError } = await admin.from("projects").update({ team_id: team.id }).eq("id", project.id);
  if (updateError) throw new Error(updateError.message);
  for (const member of team.members) {
    if (member.status !== "active" || !member.userId || member.userId === input.userId) continue;
    await upsertProjectCollaborator({
      projectId: project.id,
      userId: member.userId,
      role: "contributor",
      invitedBy: input.userId,
    });
  }
  const next = await loadTeam(team.id, input.email.trim().toLowerCase(), input.userId);
  if (!next) throw new Error("Vault attached but the team could not be loaded.");
  return next;
}

export async function shareVaultWithCustomerTeam(input: {
  userId: string;
  email: string;
  projectId: string;
}): Promise<CustomerTeamView> {
  const team = await attachVaultToCustomerTeam(input);
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Team storage is not configured.");
  for (const member of team.members) {
    if (member.status !== "active" || !member.userId || member.userId === input.userId) continue;
    await upsertProjectCollaborator({
      projectId: input.projectId,
      userId: member.userId,
      role: "contributor",
      invitedBy: input.userId,
    });
  }
  return team;
}

async function teamForActor(input: {
  userId: string;
  email: string;
  teamId?: string | null;
  actorRole?: string | null;
}): Promise<CustomerTeamView> {
  const team = input.teamId
    ? await loadTeam(input.teamId, input.email, input.userId)
    : await findCustomerTeamForUser(input);
  if (!team) throw new Error("You are not on a team.");
  return team;
}

export async function removeCustomerTeamMember(input: {
  userId: string;
  email: string;
  memberEmail: string;
  teamId?: string | null;
  actorRole?: string | null;
}): Promise<CustomerTeamView> {
  const team = await teamForActor(input);
  const actorRole = input.actorRole === "billing" ? "billing" : team.role;
  const target = team.members.find((member) => member.email === input.memberEmail.trim().toLowerCase());
  if (!target) throw new Error("That person is not on the team.");
  const gate = assertCanRemoveSeat({
    actorRole,
    targetRole: target.role,
    actorEmail: input.email,
    targetEmail: target.email,
  });
  if (!gate.ok) throw new Error(gate.message);
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Team storage is not configured.");
  const { error } = await admin.from("customer_team_members").delete().eq("id", target.id);
  if (error) throw new Error(error.message);
  if (target.userId) {
    const { deleteShapeCopiesForUser } = await import("@/lib/db/geometry-training");
    await deleteShapeCopiesForUser(target.userId);
  }
  const next = await loadTeam(team.id, input.email.trim().toLowerCase(), input.userId);
  if (!next) throw new Error("Seat removed but the team could not be loaded.");
  return next;
}

export async function leaveCustomerTeam(input: {
  userId: string;
  email: string;
  teamId?: string | null;
}): Promise<CustomerTeamView | null> {
  const team = await teamForActor(input);
  const gate = assertCanLeaveTeam({ role: team.role });
  if (!gate.ok) throw new Error(gate.message);
  const mine = team.members.find((member) => member.userId === input.userId || member.email === input.email.trim().toLowerCase());
  if (!mine) throw new Error("You are not on that team.");
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Team storage is not configured.");
  const { error } = await admin.from("customer_team_members").delete().eq("id", mine.id);
  if (error) throw new Error(error.message);
  const { deleteShapeCopiesForUser } = await import("@/lib/db/geometry-training");
  await deleteShapeCopiesForUser(input.userId);
  return findCustomerTeamForUser(input);
}

export async function transferCustomerTeam(input: {
  userId: string;
  email: string;
  memberEmail: string;
  teamId?: string | null;
  actorRole?: string | null;
}): Promise<CustomerTeamView> {
  const team = await teamForActor(input);
  const actorRole = input.actorRole === "billing" ? "billing" : team.role;
  const target = team.members.find((member) => member.email === input.memberEmail.trim().toLowerCase());
  if (!target) throw new Error("That person is not on the team.");
  if (!target.userId) throw new Error("That seat has not been taken yet.");
  const gate = assertCanTransferTeam({ actorRole, targetStatus: target.status });
  if (!gate.ok) throw new Error(gate.message);
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Team storage is not configured.");
  const owner = team.members.find((member) => member.role === "owner");
  if (owner) {
    const { error } = await admin.from("customer_team_members").update({ role: "member" }).eq("id", owner.id);
    if (error) throw new Error(error.message);
  }
  const { error: promoteError } = await admin.from("customer_team_members").update({ role: "owner" }).eq("id", target.id);
  if (promoteError) throw new Error(promoteError.message);
  const { error: teamError } = await admin.from("customer_teams").update({ owner_id: target.userId }).eq("id", team.id);
  if (teamError) throw new Error(teamError.message);
  const next = await loadTeam(team.id, input.email.trim().toLowerCase(), input.userId);
  if (!next) throw new Error("Team handed off but could not be loaded.");
  return next;
}
