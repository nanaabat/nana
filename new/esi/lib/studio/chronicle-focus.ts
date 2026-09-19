/**
 * Resolve which vault gets the full tip-first timeline on studio cold start.
 * Other vaults stay lean (empty frames) until the client loads them on demand.
 */
export function resolveStudioChronicleFocusProjectId(
  projects: Array<{ id: string; event_count: number; state_count: number }>,
  focusProjectId?: string | null,
): string | null {
  const focus = typeof focusProjectId === "string" ? focusProjectId.trim() : "";
  if (focus && projects.some((p) => p.id === focus)) {
    return focus;
  }
  const withHistory = projects.find((p) => p.event_count > 0 || p.state_count > 0);
  return withHistory?.id ?? projects[0]?.id ?? null;
}

/** SessionStorage / WarmCache scope for the studio cockpit vault list. */
export function studioChronicleWarmScope(userIsh: string): string {
  const key = userIsh.trim() || "anon";
  return `studio-chronicle:${key}`;
}
