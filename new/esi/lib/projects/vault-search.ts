/** Case-insensitive match for vault workflow search (Office Hours, Checks, Crit, Pinup). */

export function matchesVaultSearch(haystack: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return haystack.toLowerCase().includes(q);
}

export function filterByVaultSearch<T extends { title: string }>(rows: T[], query: string): T[] {
  const q = query.trim();
  if (!q) return rows;
  return rows.filter((row) => matchesVaultSearch(row.title, q));
}
