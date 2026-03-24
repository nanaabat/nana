import { createSupabaseServerClient } from "@/lib/db/server";
import { OOO_MODULE_IDS, type OOOModuleId } from "@/lib/ooo/module-ids";

const allowed = new Set<string>(OOO_MODULE_IDS as unknown as string[]);

/**
 * Per-account module list from DB. `null` = no row → caller uses deployment ceiling only.
 */
export async function fetchUserOOOModulesOverride(userId: string): Promise<OOOModuleId[] | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("user_ooo_entitlements")
    .select("modules")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    if (/user_ooo_entitlements|relation|does not exist/i.test(error.message)) {
      return null;
    }
    throw new Error(error.message);
  }
  if (!data || !Array.isArray(data.modules)) return null;

  const out: OOOModuleId[] = [];
  const seen = new Set<string>();
  for (const raw of data.modules) {
    const id = String(raw ?? "")
      .trim()
      .toUpperCase();
    if (!id || !allowed.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id as OOOModuleId);
  }
  return out;
}
