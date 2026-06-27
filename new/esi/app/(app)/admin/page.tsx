import { redirect } from "next/navigation";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { AdminBetaRequests } from "@/components/admin/AdminBetaRequests";

export default async function AdminPage() {
  const admin = await getAdminUserOrNull();
  if (!admin?.email) {
    redirect("/dashboard");
  }

  return <AdminBetaRequests adminEmail={admin.email} />;
}
