import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdminUserOrNull, isOgAdminEmail } from "@/lib/auth/require-admin";
import { resolveAdminCapabilities } from "@/lib/auth/require-capability";
import { getCurrentUser } from "@/lib/auth/session";
import { isSchedulerHost } from "@/lib/beta/host-calendar";
import type { AdminCapability } from "@/lib/admin/team-access";
import type { User } from "@supabase/supabase-js";

export type AdminGateOk = {
  ok: true;
  user: User;
  admin: User;
  adminEmail: string;
  isOgAdmin: boolean;
  isHost: boolean;
  capabilities: AdminCapability[];
};

export type AdminGateDenied = {
  ok: false;
  element: ReactNode;
};

export async function requireAdminPage(
  nextPath: string,
): Promise<AdminGateOk | AdminGateDenied> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  const admin = await getAdminUserOrNull();
  if (!admin) {
    return {
      ok: false,
      element: (
        <div className="esi-admin">
          <div className="esi-admin__error" role="alert">
            <p className="esi-admin__panel-title">Admin access required</p>
            <p className="esi-admin__lede">
              Signed in as <strong>{user.email}</strong>, but that email is not on the admin team.
            </p>
            <ul className="esi-admin__security-list">
              <li>
                Ask an OG admin to add you under Access, or sign in with an authorized account.
              </li>
            </ul>
            <p className="mt-4">
              <Link href="/studio" className="esi-admin__refresh">
                ← Back to studio
              </Link>
            </p>
          </div>
        </div>
      ),
    };
  }

  const capabilities = await resolveAdminCapabilities(admin.email ?? "");
  return {
    ok: true,
    user,
    admin,
    adminEmail: admin.email ?? "admin",
    isOgAdmin: isOgAdminEmail(admin.email),
    isHost: isSchedulerHost(admin.email),
    capabilities,
  };
}

export function denyIfMissingCapability(
  capabilities: AdminCapability[],
  need: AdminCapability | null,
  consoleLabel: string,
): ReactNode | null {
  if (!need) return null;
  if (capabilities.includes(need)) return null;
  return (
    <div className="esi-admin__panel" style={{ padding: "1.25rem" }}>
      <p className="esi-admin__panel-title">Capability required</p>
      <p className="esi-admin__lede">
        You do not have <code>{need}</code>, which is required for {consoleLabel}. Ask an OG admin
        under Access.
      </p>
      <Link href="/admin" className="esi-admin__refresh">
        ← Admin OS home
      </Link>
    </div>
  );
}
