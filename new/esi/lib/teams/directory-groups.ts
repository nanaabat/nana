import { normalizeTeamEmail } from "@/lib/teams/customer-team";

const ENTERPRISE_USER = "urn:ietf:params:scim:schemas:extension:enterprise:2.0:User";

export function scimUserAssignment(body: Record<string, unknown>): {
  email: string;
  managerRef: string | null;
  license: string | null;
} {
  const emails = body.emails as { value?: string }[] | undefined;
  const email = normalizeTeamEmail(String(body.userName || emails?.[0]?.value || ""));
  const ext = (body[ENTERPRISE_USER] ?? {}) as { manager?: { value?: string }; license?: string };
  const managerRaw = String(ext.manager?.value || "").trim();
  return {
    email,
    managerRef: managerRaw ? managerRaw.slice(0, 80) : null,
    license: String(ext.license || "").trim().slice(0, 40) || null,
  };
}

export function scimGroupDraft(body: {
  displayName?: string;
  externalId?: string;
  members?: { value?: string }[];
}): { ok: true; name: string; externalId: string | null; memberIds: string[] } | { ok: false; message: string } {
  const name = String(body.displayName || "").trim().slice(0, 80);
  if (!name) return { ok: false, message: "A group needs a name." };
  const externalId = String(body.externalId || "").trim().slice(0, 80) || null;
  const memberIds = (body.members ?? [])
    .map((member) => String(member.value || "").trim())
    .filter(Boolean)
    .slice(0, 500);
  return { ok: true, name, externalId, memberIds };
}

export function scimGroupPatch(operations: { op?: string; path?: string; value?: unknown }[]): {
  add: string[];
  remove: string[];
} {
  const add: string[] = [];
  const remove: string[] = [];
  for (const operation of operations) {
    const kind = String(operation.op || "").toLowerCase();
    const path = String(operation.path || "");
    if (kind === "add") {
      const values = Array.isArray(operation.value) ? operation.value : [];
      for (const item of values) {
        const id = String((item as { value?: string }).value || "").trim();
        if (id) add.push(id);
      }
    }
    if (kind === "remove") {
      const match = path.match(/value eq "([^"]+)"/i);
      if (match?.[1]) remove.push(match[1]);
    }
  }
  return { add, remove };
}
