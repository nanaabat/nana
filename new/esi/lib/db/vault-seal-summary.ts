import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { summarizeVaultSeals, type VaultSealSummary } from "@/lib/projects/vault-seals";

/** Call only with already-authorized vaults. Count persisted seals, never project edits or mirrored events. */
export async function attachVaultSealSummaries<T extends { id: string }>(projects: T[]): Promise<(T & VaultSealSummary)[]> {
  if (!projects.length) return projects;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return projects;
  const ids = projects.map(p => p.id);
  type Row = Record<string, unknown>;
  async function read(table: string, columns: string, key: string, values: string[], filter?: [string, string | null]): Promise<Row[]> {
    if (!values.length) return [];
    const rows: Row[] = [];
    for (let start = 0; ; start += 500) {
      let q = admin!.from(table).select(columns).in(key, values).order("id").range(start, start + 499);
      if (filter) q = filter[1] === null ? q.is(filter[0], null) : q.eq(filter[0], filter[1]);
      const { data, error } = await q;
      if (error) {
        // These optional legacy stores are absent in some installations.
        if (error.code === "42P01" || error.code === "PGRST205") return [];
        throw new Error(error.message);
      }
      rows.push(...(data ?? []) as unknown as Row[]);
      if (!data || data.length < 500) break;
    }
    return rows;
  }
  try {
    const { data: links, error: linkError } = await admin.from("ooo_vault_links").select("vault_id, esi_project_id").in("esi_project_id", ids);
    if (linkError && !["42P01", "PGRST205"].includes(linkError.code)) throw new Error(linkError.message);
    const projectByVault = new Map<string, string>(ids.map(id => [id, id]));
    for (const link of links ?? []) projectByVault.set(String(link.vault_id), String(link.esi_project_id));
    const vaultIds = [...projectByVault.keys()];
    const [echo, gos, commits] = await Promise.all([
      read("ooo_echo_seals", "id, vault_id, tip_record_id, sealed_at", "vault_id", vaultIds, ["dismissed_at", null]),
      read("gos_moments", "id, vault_id, created_at", "vault_id", vaultIds),
      read("states", "id, project_id, created_at", "project_id", ids, ["state_type", "commit"]),
    ]);
    const byProject = new Map<string, { id: string; createdAt: string }[]>();
    const add = (pid: string, id: string, createdAt: string) => {
      const list = byProject.get(pid) ?? []; list.push({ id, createdAt }); byProject.set(pid, list);
    };
    for (const row of commits) add(String(row.project_id), String(row.id), String(row.created_at));
    for (const row of gos) {
      const pid = projectByVault.get(String(row.vault_id));
      if (pid) add(pid, String(row.id), String(row.created_at));
    }
    // Echo mirrors the same tip into events/moments: the tip identity prevents double counting.
    for (const row of echo) {
      const pid = projectByVault.get(String(row.vault_id));
      if (pid) add(pid, String(row.tip_record_id || row.id), String(row.sealed_at));
    }
    return projects.map(p => ({ ...p, ...summarizeVaultSeals(byProject.get(p.id) ?? []) }));
  } catch (error) {
    console.error("Vault seal summary unavailable", error);
    // Preserve the known legacy total; do not fabricate dates or erase vaults on a failed refresh.
    return projects;
  }
}
