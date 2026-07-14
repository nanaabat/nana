/**
 * Rich preview dataset 7 vaults × many versions, public feed with photo/video moments.
 * Used by /demo/* routes (no database required).
 */

import type { StudioVaultChronicle } from "@/lib/db/states";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import type { ProfileMoment, PublicProfile } from "@/types/profile";
import type { ProjectWithMeta } from "@/types/project";
import type { StateWithFile } from "@/types/state";

export const DEMO_HANDLE = "nana-studio";

const NOW = new Date("2026-06-08T18:00:00.000Z");
const USER_ID = "demo-user";
const OWNER_SLUG = DEMO_HANDLE;

function daysAgo(n: number, hour = 14): string {
  const d = new Date(NOW);
  d.setUTCDate(d.getUTCDate() - n);
  d.setUTCHours(hour, 0, 0, 0);
  return d.toISOString();
}

function demoImage(seed: string, w = 1400, h = 900): string {
  return `https://picsum.photos/seed/esi-${seed}/${w}/${h}`;
}

/** Short loop reliable for feed cards */
export const DEMO_VIDEO_URL =
  "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4";

const VAULT_SPECS = [
  { id: "demo-v1", title: "GT surfacing study", slug: "gt-surfacing", versions: 12, visibility: "public" as const, seed: "gt-surf" },
  { id: "demo-v2", title: "Pavilion shell", slug: "pavilion-shell", versions: 8, visibility: "public" as const, seed: "pavilion" },
  { id: "demo-v3", title: "Chair lineage", slug: "chair-lineage", versions: 5, visibility: "private" as const, seed: "chair" },
  { id: "demo-v4", title: "Robot arm .3dm", slug: "robot-arm", versions: 15, visibility: "public" as const, seed: "robot" },
  { id: "demo-v5", title: "Brand system", slug: "brand-system", versions: 6, visibility: "unlisted" as const, seed: "brand" },
  { id: "demo-v6", title: "Gallery install", slug: "gallery-install", versions: 9, visibility: "private" as const, seed: "gallery" },
  { id: "demo-v7", title: "Sketchbook scans", slug: "sketchbook", versions: 4, visibility: "private" as const, seed: "sketch" },
] as const;

const COMMIT_MESSAGES = [
  "First massing pass",
  "Panel breakup",
  "Highlight pass",
  "Wheel arch refinement",
  "Studio lighting render",
  "Client review export",
  "Branch: alternate roof",
  "Merge door + glass",
  "Final surfacing freeze",
  "Presentation PDF",
  "Restore v04 body",
  "Ship for fabrication",
  "Wireframe cleanup",
  "Material pass",
];

function mockState(
  projectId: string,
  index: number,
  total: number,
  vaultSeed: string,
  message: string,
  filename: string
): StateWithFile {
  const id = `${projectId}-state-${index + 1}`;
  const isCurrent = index === total - 1;
  const path = `${USER_ID}/${id}/preview.jpg`;
  const imageUrl = demoImage(vaultSeed, 1200, 800);
  return {
    id,
    project_id: projectId,
    created_by: USER_ID,
    created_at: daysAgo(total - index, 9 + (index % 6)),
    state_type: "commit",
    commit_message: message,
    parent_state_id: index > 0 ? `${projectId}-state-${index}` : null,
    current: isCurrent,
    source: index % 3 === 0 ? "sync_client" : "web_manual",
    lane_key: (["model", "drawings", "presentation"] as const)[index % 3],
    lineage_type: index === 0 ? "continues" : "continues",
    files: [
      {
        id: `${id}-file`,
        state_id: id,
        storage_path: path,
        original_filename: filename,
        file_size_bytes: 2_400_000 + index * 120_000,
        sha256: "",
        mime_type: "image/jpeg",
        artifact_role: "preview",
        created_at: daysAgo(total - index, 9 + (index % 6)),
        signed_url: imageUrl,
      },
    ],
    original_filename: filename,
    file_size_bytes: 2_400_000,
    file_type: "image/jpeg",
  };
}

function buildVaultChronicle(spec: (typeof VAULT_SPECS)[number]): StudioVaultChronicle {
  const states: StateWithFile[] = Array.from({ length: spec.versions }, (_, i) =>
    mockState(
      spec.id,
      i,
      spec.versions,
      spec.seed,
      COMMIT_MESSAGES[i % COMMIT_MESSAGES.length] ?? `Commit ${i + 1}`,
      `${spec.slug}-v${String(i + 1).padStart(2, "0")}.3dm`
    )
  );

  const frames: PublicChronicleFrame[] = states.map((state, index) => ({
    stateId: state.id,
    label: state.commit_message ?? `v${index + 1}`,
    previewUrl: state.files?.[0]?.signed_url ?? null,
    previewKind: state.files?.[0]?.signed_url ? "image" : "none",
    createdAt: state.created_at,
    index,
    filename: state.original_filename ?? undefined,
    isLatest: index === states.length - 1,
    branchName: "main",
  }));

  return {
    project: {
      id: spec.id,
      title: spec.title,
      slug: spec.slug,
      state_count: spec.versions,
      event_count: spec.versions,
      last_state_at: states[states.length - 1]?.created_at ?? null,
      visibility: spec.visibility,
      fork_parent_id: null,
    },
    frames,
    branches: ["main"],
    states,
  };
}

export const DEMO_STUDIO_VAULTS: StudioVaultChronicle[] = VAULT_SPECS.map(buildVaultChronicle);

export const DEMO_PUBLIC_PROFILE: PublicProfile = {
  handle: DEMO_HANDLE,
  displayName: "Nana A.",
  tagline: "Automotive surfacing · pavilion work · the studio behind the feed",
  bio: "I post the real work WIP in Rhino, review nights, and the moments between commits. Every vault is a time machine you can scrub.",
  avatarUrl: demoImage("avatar", 400, 400),
};

export const DEMO_PROJECTS: ProjectWithMeta[] = VAULT_SPECS.map((spec, i) => ({
  id: spec.id,
  owner_id: USER_ID,
  title: spec.title,
  description: null,
  visibility: spec.visibility,
  created_at: daysAgo(90 - i * 8),
  updated_at: daysAgo(2 + i),
  slug: spec.slug,
  owner_slug: OWNER_SLUG,
  license: null,
  readme: null,
  template_key: null,
  last_state_at: daysAgo(1 + (i % 4)),
  state_count: spec.versions,
  storage_bytes: spec.versions * 48_000_000,
  fork_parent_id: null,
  star_count: 12 + i * 3,
  public_page_visits: 40 + i * 10,
  fork_count: i % 2,
}));

export const DEMO_PUBLIC_MOMENTS: ProfileMoment[] = [
  {
    id: "demo-m1",
    kind: "media",
    visibility: "public",
    caption: "Night session surfacing the shoulder line before tomorrow's review.",
    createdAt: daysAgo(1, 22),
    mediaUrl: demoImage("night-session", 900, 1200),
    mediaKind: "photo",
  },
  {
    id: "demo-m2",
    kind: "media",
    visibility: "public",
    caption: "Timelapse of the pavilion mesh coming together 40 minutes compressed.",
    createdAt: daysAgo(3, 16),
    mediaUrl: DEMO_VIDEO_URL,
    mediaKind: "video",
  },
  {
    id: "demo-m3",
    kind: "project",
    visibility: "public",
    caption: "GT surfacing study hit v12 full Chronicle on the vault.",
    createdAt: daysAgo(2),
    projectId: "demo-v1",
    projectTitle: "GT surfacing study",
    stateCount: 12,
  },
  {
    id: "demo-m4",
    kind: "media",
    visibility: "public",
    caption: "Clay + screen how I compare before locking a surface.",
    createdAt: daysAgo(5),
    mediaUrl: demoImage("clay-screen", 1200, 900),
    mediaKind: "photo",
  },
  {
    id: "demo-m5",
    kind: "live",
    visibility: "public",
    caption: "Live from the studio robot arm iteration printing now.",
    createdAt: daysAgo(6, 11),
  },
  {
    id: "demo-m6",
    kind: "media",
    visibility: "public",
    caption: "Behind the presentation deck layout pass in Illustrator.",
    createdAt: daysAgo(8),
    mediaUrl: demoImage("deck-layout", 1200, 800),
    mediaKind: "photo",
  },
  {
    id: "demo-m7",
    kind: "project",
    visibility: "public",
    caption: "Robot arm vault 15 commits, branch at v09.",
    createdAt: daysAgo(4),
    projectId: "demo-v4",
    projectTitle: "Robot arm .3dm",
    stateCount: 15,
  },
  {
    id: "demo-m8",
    kind: "media",
    visibility: "public",
    caption: "Walking the gallery install mock-up scale check on site.",
    createdAt: daysAgo(10),
    mediaUrl: DEMO_VIDEO_URL,
    mediaKind: "video",
  },
  {
    id: "demo-m9",
    kind: "behind",
    visibility: "public",
    caption: "Coffee, calipers, and a Chronicle open on the second screen.",
    createdAt: daysAgo(12),
    mediaUrl: demoImage("studio-desk", 1000, 1000),
    mediaKind: "photo",
  },
];

export const DEMO_PUBLIC_PROJECTS = DEMO_PROJECTS.filter((p) => p.visibility === "public").map((p) => ({
  id: p.id,
  title: p.title,
  slug: p.slug,
  state_count: p.state_count,
  last_state_at: p.last_state_at,
}));

export const DEMO_ACTIVITY_STATS = {
  vaults: DEMO_PROJECTS.length,
  totalCommits: DEMO_PROJECTS.reduce((s, p) => s + p.state_count, 0),
  publicMoments: DEMO_PUBLIC_MOMENTS.length,
  streakDays: 9,
  activeDays: 42,
};
