import { createDoudServiceRoleClient } from "@/lib/db/doud-service-role";

/**
 * Database for Doud't Click scores.
 * This is Doud's own project, not the shared Esi database.
 * Callers (including the score store from the click upgrade) must use this
 * and must not call createSupabaseServiceRoleClient.
 */
export function doudClickDatabase() {
  return createDoudServiceRoleClient();
}
