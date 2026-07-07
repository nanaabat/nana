import { jsonError, jsonOk } from "@/lib/api/http-error";
import { accessProfileForSource } from "@/lib/admin/team-access";
import { getAdminUserOrNull, isOgAdminEmail } from "@/lib/auth/require-admin";
import {
  addTeamAdminEmail,
  fetchTeamAdminRoster,
  removeTeamAdminEmail,
} from "@/lib/db/team-admins";

function rosterWithAccess(admins: Awaited<ReturnType<typeof fetchTeamAdminRoster>>) {
  return admins.map((row) => ({
    ...row,
    access: accessProfileForSource(row.source),
  }));
}

export async function GET(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  const roster = await fetchTeamAdminRoster();
  return jsonOk(request, {
    admins: rosterWithAccess(roster),
    viewer: {
      email: admin.email,
      is_og: isOgAdminEmail(admin.email),
      access: accessProfileForSource(isOgAdminEmail(admin.email) ? "env" : "db"),
    },
  });
}

export async function POST(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin?.email || !isOgAdminEmail(admin.email)) {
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
      { status: 201 }
    );
  } catch (e) {
    return jsonError(request, 400, {
      code: "add_failed",
      message: e instanceof Error ? e.message : "Could not add admin",
    });
  }
}

export async function DELETE(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin?.email || !isOgAdminEmail(admin.email)) {
    return jsonError(request, 403, {
      code: "forbidden",
      message: "Only OG admins (ESI_ADMIN_EMAILS) can remove team members",
    });
  }

  const url = new URL(request.url);
  const email = url.searchParams.get("email")?.trim();
  if (!email) {
    return jsonError(request, 400, { code: "invalid_email", message: "Email query param required" });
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
