import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export async function recordAdminAccessEvent(input: {
  actorEmail: string;
  actorUserId?: string | null;
  action: string;
  resource?: string | null;
  meta?: Record<string, unknown>;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  const email = input.actorEmail.trim().toLowerCase();
  if (!email) return;
  const { error } = await admin.from("admin_access_events").insert({
    actor_email: email,
    actor_user_id: input.actorUserId ?? null,
    action: input.action.slice(0, 64),
    resource: input.resource?.slice(0, 256) ?? null,
    meta: input.meta ?? {},
  });
  if (error) {
    // Table may not exist until migration is applied — don't break admin UI.
    if (!/admin_access_events|does not exist/i.test(error.message)) {
      console.error("[admin_access_events]", error.message);
    }
  }
}
