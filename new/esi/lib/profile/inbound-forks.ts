/** Sum of inbound vault forks (others forked this user's projects). Client-safe. */
export function sumInboundVaultForks(projects: { forkCount?: number }[]): number {
  return projects.reduce((n, p) => n + Math.max(0, Math.floor(Number(p.forkCount ?? 0))), 0);
}
