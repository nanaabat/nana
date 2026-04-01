export type MemoryPrimitive =
  | "event_backbone"
  | "artifact_cas"
  | "state_views"
  | "review_merge"
  | "replay_intelligence";

export type MemorySurface =
  | "replay_moments"
  | "replay_events"
  | "replay_decisions"
  | "replay_outcomes"
  | "replay_episodes"
  | "constraints"
  | "staging"
  | "pull_requests";

export function getMemoryLayerEnvelope(input: {
  surface: MemorySurface;
  capabilities: string[];
  projectId?: string | null;
}) {
  return {
    ooo_memory_contract_version: "v1",
    model: "memory_infrastructure",
    project_id: input.projectId ?? null,
    surface: input.surface,
    primitives: [
      "event_backbone",
      "artifact_cas",
      "state_views",
      "review_merge",
      "replay_intelligence",
    ] as MemoryPrimitive[],
    capabilities: input.capabilities,
    note: "Versioning is one subsystem within OOO memory infrastructure.",
  };
}

