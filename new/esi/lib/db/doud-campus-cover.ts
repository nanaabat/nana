import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

function missingTable(message: string): boolean {
  return /doud_campus_signups|relation|does not exist/i.test(message);
}

/** True when this account signed Doud Campus terms. Email match counts before user_id is attached. */
export async function campusTermsCoverUser(user: {
  id: string;
  email?: string | null;
}): Promise<boolean> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin || !user.id) return false;

  const byId = await admin
    .from("doud_campus_signups")
    .select("id")
    .eq("user_id", user.id)
    .limit(1);
  if (byId.error) return missingTable(byId.error.message) ? false : false;
  if ((byId.data ?? []).length > 0) return true;

  const email = user.email?.trim().toLowerCase() ?? "";
  if (!email) return false;
  const byEmail = await admin
    .from("doud_campus_signups")
    .select("id")
    .eq("email", email)
    .limit(1);
  if (byEmail.error) return false;
  return (byEmail.data ?? []).length > 0;
}
