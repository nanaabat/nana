import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { scimGroupDraft, scimGroupPatch, scimUserAssignment } from "@/lib/teams/directory-groups";
import { assertCompanyDomain } from "@/lib/teams/enterprise";

const ENTERPRISE_USER = "urn:ietf:params:scim:schemas:extension:enterprise:2.0:User";

type MemberRow = {
  id: string;
  email: string;
  status: string;
  manager_ref: string | null;
  license: string | null;
};

function scimUser(row: MemberRow) {
  return {
    schemas: ["urn:ietf:params:scim:schemas:core:2.0:User", ENTERPRISE_USER],
    id: row.id,
    userName: row.email,
    active: row.status === "active" || row.status === "invited",
    [ENTERPRISE_USER]: {
      manager: row.manager_ref ? { value: row.manager_ref } : undefined,
      license: row.license || undefined,
    },
  };
}

export async function listScimUsers(teamId: string) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data } = await admin
    .from("customer_team_members")
    .select("id, email, status, manager_ref, license")
    .eq("team_id", teamId);
  return ((data ?? []) as MemberRow[]).map(scimUser);
}

export async function createScimUser(input: {
  teamId: string;
  domain: string;
  body: Record<string, unknown>;
}): Promise<{ ok: true; user: ReturnType<typeof scimUser> } | { ok: false; message: string }> {
  const fields = scimUserAssignment(input.body);
  const domain = assertCompanyDomain(fields.email, input.domain);
  if (!domain.ok) return domain;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, message: "unavailable" };
  const { data, error } = await admin
    .from("customer_team_members")
    .insert({
      team_id: input.teamId,
      email: fields.email,
      role: "member",
      status: "invited",
      manager_ref: fields.managerRef,
      license: fields.license,
    })
    .select("id, email, status, manager_ref, license")
    .single();
  if (error) return { ok: false, message: error.message };
  return { ok: true, user: scimUser(data as MemberRow) };
}

export async function patchScimUser(input: {
  id: string;
  domain: string;
  body: Record<string, unknown>;
}): Promise<{ ok: true; user: ReturnType<typeof scimUser> } | { ok: false; status: number; message: string }> {
  const fields = scimUserAssignment(input.body);
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, status: 503, message: "unavailable" };
  const patch: { manager_ref?: string | null; license?: string | null; email?: string } = {};
  if (fields.managerRef) patch.manager_ref = fields.managerRef;
  if (fields.license) patch.license = fields.license;
  if (fields.email) {
    const domain = assertCompanyDomain(fields.email, input.domain);
    if (!domain.ok) return { ok: false, status: 400, message: domain.message };
    patch.email = fields.email;
  }
  const { data, error } = await admin
    .from("customer_team_members")
    .update(patch)
    .eq("id", input.id)
    .select("id, email, status, manager_ref, license")
    .maybeSingle();
  if (error) return { ok: false, status: 400, message: error.message };
  if (!data) return { ok: false, status: 404, message: "Not found" };
  return { ok: true, user: scimUser(data as MemberRow) };
}

export async function listScimGroups(enterpriseId: string) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data } = await admin
    .from("customer_directory_groups")
    .select("id, display_name, external_id")
    .eq("enterprise_id", enterpriseId);
  const groups = (data ?? []) as { id: string; display_name: string; external_id: string | null }[];
  const resources = [];
  for (const group of groups) {
    const { data: members } = await admin
      .from("customer_directory_group_members")
      .select("member_id")
      .eq("group_id", group.id);
    resources.push({
      schemas: ["urn:ietf:params:scim:schemas:core:2.0:Group"],
      id: group.id,
      displayName: group.display_name,
      externalId: group.external_id,
      members: ((members ?? []) as { member_id: string }[]).map((row) => ({ value: row.member_id })),
    });
  }
  return resources;
}

export async function createScimGroup(input: {
  enterpriseId: string;
  body: { displayName?: string; externalId?: string; members?: { value?: string }[] };
}) {
  const draft = scimGroupDraft(input.body);
  if (!draft.ok) return draft;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false as const, message: "unavailable" };
  const { data, error } = await admin
    .from("customer_directory_groups")
    .insert({
      enterprise_id: input.enterpriseId,
      display_name: draft.name,
      external_id: draft.externalId,
    })
    .select("id, display_name, external_id")
    .single();
  if (error) return { ok: false as const, message: error.message };
  const group = data as { id: string; display_name: string; external_id: string | null };
  for (const memberId of draft.memberIds) {
    await admin.from("customer_directory_group_members").insert({ group_id: group.id, member_id: memberId });
  }
  return {
    ok: true as const,
    group: {
      schemas: ["urn:ietf:params:scim:schemas:core:2.0:Group"],
      id: group.id,
      displayName: group.display_name,
      externalId: group.external_id,
      members: draft.memberIds.map((value) => ({ value })),
    },
  };
}

export async function patchScimGroup(input: {
  enterpriseId: string;
  groupId: string;
  operations: { op?: string; path?: string; value?: unknown }[];
}) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false as const, status: 503, message: "unavailable" };
  const { data: group } = await admin
    .from("customer_directory_groups")
    .select("id")
    .eq("id", input.groupId)
    .eq("enterprise_id", input.enterpriseId)
    .maybeSingle();
  if (!group) return { ok: false as const, status: 404, message: "Not found" };
  const patch = scimGroupPatch(input.operations);
  for (const memberId of patch.add) {
    await admin.from("customer_directory_group_members").insert({ group_id: input.groupId, member_id: memberId });
  }
  for (const memberId of patch.remove) {
    await admin.from("customer_directory_group_members").delete().eq("group_id", input.groupId).eq("member_id", memberId);
  }
  return { ok: true as const };
}

export async function deleteScimGroup(input: { enterpriseId: string; groupId: string }) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false as const, status: 503, message: "unavailable" };
  const { data } = await admin
    .from("customer_directory_groups")
    .delete()
    .eq("id", input.groupId)
    .eq("enterprise_id", input.enterpriseId)
    .select("id")
    .maybeSingle();
  if (!data) return { ok: false as const, status: 404, message: "Not found" };
  return { ok: true as const };
}
