import Link from "next/link";
import { AdminWaitlistSignups } from "@/components/admin/AdminWaitlistSignups";
import { denyIfMissingCapability, requireAdminPage } from "@/lib/admin/require-admin-page";

export default async function AdminWaitlistPage() {
  const gate = await requireAdminPage("/admin/waitlist");
  if (!gate.ok) return gate.element;

  const denied = denyIfMissingCapability(
    gate.capabilities,
    "admin_console",
    "Pricing waitlist",
  );
  if (denied) return denied;

  return (
    <div className="esi-admin">
      <header className="esi-admin__hero">
        <div className="esi-admin__hero-row">
          <div>
            <p className="esi-admin__eyebrow">Growth · Pricing</p>
            <h1 className="esi-admin__title">Pricing waitlist</h1>
            <p className="esi-admin__lede">
              Review the emails and plans collected by pricing waitlist forms. Search, filter,
              export, or remove test entries.
            </p>
          </div>
          <div className="esi-admin__hero-actions">
            <Link href="/pricing" className="esi-admin__refresh">
              Open pricing
            </Link>
            <Link href="/admin" className="esi-admin__refresh">
              All consoles
            </Link>
            <span className="esi-admin__whoami" title={gate.adminEmail}>
              <span className="esi-admin__whoami-dot" aria-hidden />
              {gate.adminEmail}
            </span>
          </div>
        </div>
      </header>
      <AdminWaitlistSignups />
    </div>
  );
}
