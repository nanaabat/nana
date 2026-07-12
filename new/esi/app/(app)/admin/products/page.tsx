import { AdminShellStub } from "@/components/admin/AdminShellStub";
import { denyIfMissingCapability, requireAdminPage } from "@/lib/admin/require-admin-page";
import { getConsole } from "@/lib/admin/consoles";

export default async function AdminProductsPage() {
  const gate = await requireAdminPage("/admin/products");
  if (!gate.ok) return gate.element;

  const console = getConsole("products");
  const denied = denyIfMissingCapability(gate.capabilities, console.capability, console.label);
  if (denied) return denied;

  return (
    <AdminShellStub
      consoleId="products"
      adminEmail={gate.adminEmail}
      title="Products — surfaces & access"
      body="Restricted miniapp grants and the program catalog currently live under Growth → Access / Miniapps. This console will own product-surface grants and feature flags without mixing field-lead payouts."
      links={[
        { href: "/admin/growth?panel=access", label: "Growth → Access →" },
        { href: "/admin/growth?panel=miniapps", label: "Growth → Miniapps →" },
      ]}
    />
  );
}
