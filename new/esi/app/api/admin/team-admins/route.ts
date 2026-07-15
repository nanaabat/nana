import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import {
  accessProfileForSource,
  TEAM_GRANTABLE_CAPABILITIES,
  type AdminCapability,
} from "@/lib/admin/team-access";
import { isOgAdminEmail } from "@/lib/auth/require-admin";
import {
  requireAdminCapability,
  resolveAdminCapabilities,
} from "@/lib/auth/require-capability";
import {
  addTeamAdminEmail,
  fetchTeamAdminRoster,
  removeTeamAdminEmail,
  setTeamAdminCapabilities,
} from "@/lib/db/team-admins";

async function rosterWithAccess(
  admins: Awaited<ReturnType<typeof fetchTeamAdminRoster>>,
) {
  return Promise.all(
    admins.map(async (row) => {
      const capabilities = await resolveAdminCapabilities(row.email);
      const base = accessProfileForSource(row.source);
      return {
        ...row,
        access: {
          ...base,
          capabilities,
          short: row.capabilities?.length
            ? `Custom capabilities (${capabilities.length})`
            : base.short,
        },
      };
    }),
  );
}

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "view_team_roster");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  const roster = await fetchTeamAdminRoster();
  const capabilities = await resolveAdminCapabilities(admin.email!);
  const base = accessProfileForSource(isOgAdminEmail(admin.email) ? "env" : "db");
  return jsonOk(request, {
    admins: await rosterWithAccess(roster),
    viewer: {
      email: admin.email,
      is_og: isOgAdminEmail(admin.email),
      access: { ...base, capabilities },
    },
  });
}

export async function POST(request: Request) {
  const originBlock = assertSameOrigin(request);
  if (originBlock) return originBlock;

  const gate = await requireAdminCapability(request, "manage_team_roster");
  if (!gate.ok) return gate.response;
  const { admin } = gate;
  if (!isOgAdminEmail(admin.email)) {
    return jsonError(request, 403, {
      code: "forbidden",
      message: "Only OG admins (ESI_ADMIN_EMAILS) can add team members",
    });
  }

  let body: { email?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const email = body.email?.trim();
  if (!email) {
    return jsonError(request, 400, { code: "invalid_email", message: "Email required" });
  }

  try {
    const row = await addTeamAdminEmail(email, admin.id);
    return jsonOk(
      request,
      {
        admin: {
          ...row,
          access: accessProfileForSource(row.source),
        },
      },
      { status: 201 },
    );
  } catch (e) {
    return jsonError(request, 400, {
      code: "add_failed",
      message: e instanceof Error ? e.message : "Could not add admin",
    });
  }
}

export async function PATCH(request: Request) {
  const originBlock = assertSameOrigin(request);
  if (originBlock) return originBlock;

  const gate = await requireAdminCapability(request, "manage_team_roster");
  if (!gate.ok) return gate.response;
  const { admin } = gate;
  if (!isOgAdminEmail(admin.email)) {
    return jsonError(request, 403, {
      code: "forbidden",
      message: "Only OG admins can set team capabilities",
    });
  }

  let body: { email?: string; capabilities?: string[] | null };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const email = body.email?.trim();
  if (!email) {
    return jsonError(request, 400, { code: "invalid_email", message: "Email required" });
  }

  const allowed = new Set<string>(TEAM_GRANTABLE_CAPABILITIES);
  let caps: string[] | null = null;
  if (body.capabilities != null) {
    if (!Array.isArray(body.capabilities)) {
      return jsonError(request, 400, {
        code: "invalid_capabilities",
        message: "capabilities must be an array or null",
      });
    }
    caps = body.capabilities
      .map((c) => String(c))
      .filter((c) => allowed.has(c)) as AdminCapability[];
  }

  try {
    const row = await setTeamAdminCapabilities(email, caps);
    const capabilities = await resolveAdminCapabilities(row.email);
    return jsonOk(request, {
      admin: {
        ...row,
        access: {
          ...accessProfileForSource("db"),
          capabilities,
        },
      },
    });
  } catch (e) {
    return jsonError(request, 400, {
      code: "update_failed",
      message: e instanceof Error ? e.message : "Could not update capabilities",
    });
  }
}

export async function DELETE(request: Request) {
  const originBlock = assertSameOrigin(request);
  if (originBlock) return originBlock;

  const gate = await requireAdminCapability(request, "manage_team_roster");
  if (!gate.ok) return gate.response;
  const { admin } = gate;
  if (!isOgAdminEmail(admin.email)) {
    return jsonError(request, 403, {
      code: "forbidden",
      message: "Only OG admins (ESI_ADMIN_EMAILS) can remove team members",
    });
  }

  const url = new URL(request.url);
  const email = url.searchParams.get("email")?.trim();
  if (!email) {
    return jsonError(request, 400, {
      code: "invalid_email",
      message: "Email query param required",
    });
  }

  try {
    await removeTeamAdminEmail(email);
    return jsonOk(request, { ok: true });
  } catch (e) {
    return jsonError(request, 400, {
      code: "remove_failed",
      message: e instanceof Error ? e.message : "Could not remove admin",
    });
  }
}
