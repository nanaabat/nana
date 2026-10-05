import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { teamSlug } from "@/lib/teams/customer-team";
import {
  assertCompanyDomain,
  assertTeamCapWithinPool,
  directoryDiff,
} from "@/lib/teams/enterprise";

export type CustomerEnterpriseView = {
  id: string;
  name: string;
  slug: string;
  emailDomain: string;
  ssoIssuer: string | null;
  ssoClientId: string | null;
  seatCount: number;
  stripeSubscriptionId: string | null;
  directoryToken: string | null;
  directoryTeamId: string | null;
  role: "billing" | "admin";
};

type EnterpriseRow = {
  id: string;
  name: string;
  slug: string;
  billing_user_id: string;
  email_domain: string;
  sso_issuer: string | null;
  sso_client_id: string | null;
  seat_count: number;
  stripe_subscription_id: string | null;
  directory_token: string | null;
  directory_team_id: string | null;
};

function mapEnterprise(row: EnterpriseRow, role: "billing" | "admin"): CustomerEnterpriseView {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    emailDomain: row.email_domain,
    ssoIssuer: row.sso_issuer,
    ssoClientId: row.sso_client_id,
    seatCount: row.seat_count,
    stripeSubscriptionId: row.stripe_subscription_id,
    directoryToken: row.directory_token,
    directoryTeamId: row.directory_team_id,
    role,
  };
}

export async function findCustomerEnterpriseForUser(input: {
  userId: string;
  email: string;
}): Promise<CustomerEnterpriseView | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const email = input.email.trim().toLowerCase();
  const { data, error } = await admin
    .from("customer_enterprise_members")
    .select("enterprise_id, role")
    .eq("user_id", input.userId)
    .limit(1)
    .maybeSingle();
  if (error || !data) {
    const byEmail = await admin
      .from("customer_enterprise_members")
      .select("enterprise_id, role")
      .eq("email", email)
      .limit(1)
      .maybeSingle();
    if (byEmail.error || !byEmail.data) return null;
    return loadEnterprise(String((byEmail.data as { enterprise_id: string }).enterprise_id), input.userId);
  }
  return loadEnterprise(String((data as { enterprise_id: string }).enterprise_id), input.userId);
}

async function loadEnterprise(id: string, viewerId: string): Promise<CustomerEnterpriseView | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin.from("customer_enterprises").select("*").eq("id", id).maybeSingle();
  if (error || !data) return null;
  const row = data as EnterpriseRow;
  const { data: member } = await admin
    .from("customer_enterprise_members")
    .select("role")
    .eq("enterprise_id", id)
    .eq("user_id", viewerId)
    .maybeSingle();
  const role = (member as { role?: string } | null)?.role === "admin" ? "admin" : "billing";
  if (!member && row.billing_user_id !== viewerId) return null;
  return mapEnterprise(row, role);
}

export async function createCustomerEnterprise(input: {
  userId: string;
  email: string;
  name: string;
  domain: string;
  seatCount: number;
  stripeSubscriptionId: string | null;
}): Promise<CustomerEnterpriseView> {
  const existing = await findCustomerEnterpriseForUser(input);
  if (existing) throw new Error("This account already has a company.");
  const domain = String(input.domain || "").trim().toLowerCase().replace(/^@/, "");
  const domainGate = assertCompanyDomain(`owner@${domain}`, domain);
  if (!domainGate.ok) throw new Error(domainGate.message);
  const name = String(input.name || "").trim();
  if (name.length < 2) throw new Error("Company name needs 2 to 80 characters.");
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Team storage is not configured.");
  const token = crypto.randomUUID().replace(/-/g, "");
  const { data, error } = await admin
    .from("customer_enterprises")
    .insert({
      name,
      slug: teamSlug(name),
      billing_user_id: input.userId,
      email_domain: domain,
      seat_count: input.seatCount,
      stripe_subscription_id: input.stripeSubscriptionId,
      directory_token: token,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  const id = String((data as { id: string }).id);
  const { error: memberError } = await admin.from("customer_enterprise_members").insert({
    enterprise_id: id,
    user_id: input.userId,
    email: input.email.trim().toLowerCase(),
    role: "billing",
  });
  if (memberError) throw new Error(memberError.message);
  const view = await loadEnterprise(id, input.userId);
  if (!view) throw new Error("Company was created but could not be loaded.");
  return view;
}

export async function userEnterpriseRole(input: {
  userId: string;
  enterpriseId: string;
}): Promise<"billing" | "admin" | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data } = await admin
    .from("customer_enterprise_members")
    .select("role")
    .eq("enterprise_id", input.enterpriseId)
    .eq("user_id", input.userId)
    .maybeSingle();
  const role = (data as { role?: string } | null)?.role;
  return role === "billing" || role === "admin" ? role : null;
}

export async function updateEnterpriseSignIn(input: {
  userId: string;
  ssoIssuer: string;
  ssoClientId: string;
  ssoClientSecret?: string;
}): Promise<CustomerEnterpriseView> {
  const company = await findCustomerEnterpriseForUser({ userId: input.userId, email: "" });
  if (!company || (company.role !== "billing" && company.role !== "admin")) {
    throw new Error("Only the company billing admin can set company sign-in.");
  }
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Team storage is not configured.");
  const issuer = input.ssoIssuer.trim().replace(/\/$/, "");
  const patch: { sso_issuer: string | null; sso_client_id: string | null; sso_client_secret?: string } = {
    sso_issuer: issuer || null,
    sso_client_id: input.ssoClientId.trim() || null,
  };
  const secret = String(input.ssoClientSecret || "").trim();
  if (secret) patch.sso_client_secret = secret;
  const { error } = await admin.from("customer_enterprises").update(patch).eq("id", company.id);
  if (error) throw new Error(error.message);
  const next = await loadEnterprise(company.id, input.userId);
  if (!next) throw new Error("Company sign-in saved but could not be loaded.");
  return next;
}

export async function adoptTeamIntoEnterprise(input: {
  userId: string;
  email: string;
  teamId: string;
}): Promise<void> {
  const company = await findCustomerEnterpriseForUser(input);
  if (!company) throw new Error("Open a company first.");
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Team storage is not configured.");
  const { data, error } = await admin
    .from("customer_teams")
    .select("id, owner_id, enterprise_id")
    .eq("id", input.teamId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const team = data as { id: string; owner_id: string; enterprise_id: string | null } | null;
  if (!team || team.owner_id !== input.userId) throw new Error("You can bring in a team you own.");
  if (team.enterprise_id && team.enterprise_id !== company.id) {
    throw new Error("That team already belongs to another company.");
  }
  const cap = assertTeamCapWithinPool({ teamSeats: company.seatCount, pool: company.seatCount });
  if (!cap.ok) throw new Error(cap.message);
  const { error: updateError } = await admin
    .from("customer_teams")
    .update({ enterprise_id: company.id, stripe_subscription_id: company.stripeSubscriptionId })
    .eq("id", team.id);
  if (updateError) throw new Error(updateError.message);
  if (!company.directoryTeamId) {
    await admin.from("customer_enterprises").update({ directory_team_id: team.id }).eq("id", company.id);
  }
}

export async function syncEnterpriseDirectory(input: {
  userId: string;
  teamId: string;
  emails: string[];
}): Promise<{ invite: string[]; remove: string[] }> {
  const company = await findCustomerEnterpriseForUser({ userId: input.userId, email: "" });
  if (!company) throw new Error("Open a company first.");
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Team storage is not configured.");
  const { data: members, error } = await admin
    .from("customer_team_members")
    .select("id, email, role, status")
    .eq("team_id", input.teamId);
  if (error) throw new Error(error.message);
  const diff = directoryDiff({
    current: (members ?? []) as { email: string; role: string; status: string }[],
    nextEmails: input.emails,
    domain: company.emailDomain,
  });
  if (!diff.ok) throw new Error(diff.message);
  for (const email of diff.invite) {
    const { error: inviteError } = await admin.from("customer_team_members").insert({
      team_id: input.teamId,
      email,
      role: "member",
      status: "invited",
    });
    if (inviteError && !/duplicate|unique/i.test(inviteError.message)) throw new Error(inviteError.message);
  }
  for (const email of diff.remove) {
    await admin.from("customer_team_members").delete().eq("team_id", input.teamId).eq("email", email);
  }
  await admin.from("customer_enterprises").update({ directory_team_id: input.teamId }).eq("id", company.id);
  return { invite: diff.invite, remove: diff.remove };
}

export async function findEnterpriseByDirectoryToken(token: string): Promise<EnterpriseRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data } = await admin.from("customer_enterprises").select("*").eq("directory_token", token).maybeSingle();
  return (data as EnterpriseRow | null) ?? null;
}

export async function listTeamAudit(input: { userId: string }): Promise<
  { createdAt: string; actorId: string; action: string; detail: string }[]
> {
  const company = await findCustomerEnterpriseForUser({ userId: input.userId, email: "" });
  if (!company) return [];
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data } = await admin
    .from("customer_team_audit")
    .select("created_at, actor_id, action, detail")
    .eq("enterprise_id", company.id)
    .order("created_at", { ascending: false })
    .limit(500);
  return ((data ?? []) as { created_at: string; actor_id: string; action: string; detail: string }[]).map((row) => ({
    createdAt: row.created_at,
    actorId: row.actor_id,
    action: row.action,
    detail: row.detail,
  }));
}

export async function setEnterpriseSeatCount(input: { userId: string; seatCount: number }): Promise<CustomerEnterpriseView> {
  const company = await findCustomerEnterpriseForUser({ userId: input.userId, email: "" });
  if (!company) throw new Error("Open a company first.");
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Team storage is not configured.");
  const { error } = await admin.from("customer_enterprises").update({ seat_count: input.seatCount }).eq("id", company.id);
  if (error) throw new Error(error.message);
  const next = await loadEnterprise(company.id, input.userId);
  if (!next) throw new Error("Company seats saved but could not be loaded.");
  return next;
}

export async function writeTeamAudit(input: {
  enterpriseId: string | null;
  teamId: string | null;
  actorId: string;
  action: string;
  detail: string;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  await admin.from("customer_team_audit").insert({
    enterprise_id: input.enterpriseId,
    team_id: input.teamId,
    actor_id: input.actorId,
    action: input.action,
    detail: input.detail.slice(0, 500),
  });
}
