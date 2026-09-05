import { buildOutgoingShareText, buildPostPermalink, publicWebShareOrigin } from "@/lib/social/share-links";
import { publicVaultDetailsHref } from "@/lib/projects/public-vault-href";

/** II.I-native share formats (not competitor surface names). */
export type Ii1ShareMode = "post" | "playstrip" | "process" | "vault" | "chronicle";

/** Presentation when opening a shared `/m/{id}` link. */
export type ShareViewPresentation = "post" | "playstrip" | "process";

export type Ii1ShareModeMeta = {
  mode: Ii1ShareMode;
  /** Short label in the mode picker */
  label: string;
  /** Delivery surface shown in preview chrome */
  surfaceLabel: string;
  hint: string;
  previewKind: "og" | "playstrip" | "process" | "link";
};

export const II1_SHARE_MODES: Ii1ShareModeMeta[] = [
  {
    mode: "post",
    label: "Post card",
    surfaceLabel: "Feed card",
    hint: "Opens the post on II.I with link preview art.",
    previewKind: "og",
  },
  {
    mode: "playstrip",
    label: "Playstrip",
    surfaceLabel: "Slide strip",
    hint: "Share the carousel. Opens in slide view on II.I.",
    previewKind: "playstrip",
  },
  {
    mode: "process",
    label: "Process",
    surfaceLabel: "Process board",
    hint: "Share the process matrix look. Opens on II.I.",
    previewKind: "process",
  },
  {
    mode: "vault",
    label: "Vault",
    surfaceLabel: "Vault room",
    hint: "Link to the vault project on II.I.",
    previewKind: "link",
  },
  {
    mode: "chronicle",
    label: "Chronicle",
    surfaceLabel: "Chronicle line",
    hint: "Link to the project chronicle on II.I.",
    previewKind: "link",
  },
];

export function availableShareModes(input: {
  projectId?: string | null;
  slideCount?: number;
  hasProcess?: boolean;
}): Ii1ShareModeMeta[] {
  return II1_SHARE_MODES.filter((m) => {
    if (m.mode === "vault" || m.mode === "chronicle") return Boolean(input.projectId?.trim());
    if (m.mode === "playstrip") return (input.slideCount ?? 0) > 1;
    if (m.mode === "process") return Boolean(input.hasProcess);
    return true;
  });
}

export type ShareLandingParams = {
  view: ShareViewPresentation;
  stillIndex: number | null;
  stampId: string | null;
  stateId: string | null;
};

function parseNonNegInt(raw: string | null | undefined): number | null {
  if (raw == null || raw === "") return null;
  const n = Number.parseInt(String(raw), 10);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

/** Parse `?view=&i=&stamp=&state=` from `/m/{id}` (and similar) landings. */
export function parseShareLandingParams(input: {
  view?: string | null;
  i?: string | null;
  stamp?: string | null;
  state?: string | null;
}): ShareLandingParams {
  return {
    view: parseShareViewParam(input.view),
    stillIndex: parseNonNegInt(input.i),
    stampId: String(input.stamp || "").trim() || null,
    stateId: String(input.state || "").trim() || null,
  };
}

export function parseShareViewParam(raw: string | null | undefined): ShareViewPresentation {
  if (raw === "playstrip") return "playstrip";
  if (raw === "process") return "process";
  return "post";
}

function appendShareQuery(
  path: string,
  query: {
    view?: string;
    i?: number | null;
    stamp?: string | null;
    state?: string | null;
    tab?: string | null;
  },
): string {
  const [base, existing = ""] = path.split("?");
  const params = new URLSearchParams(existing);
  if (query.view) params.set("view", query.view);
  if (query.tab?.trim()) params.set("tab", query.tab.trim());
  if (query.i != null && query.i >= 0) params.set("i", String(query.i));
  if (query.stamp?.trim()) params.set("stamp", query.stamp.trim());
  if (query.state?.trim()) params.set("state", query.state.trim());
  const q = params.toString();
  return q ? `${base}?${q}` : base;
}

export function buildShareUrl(input: {
  origin: string;
  postId: string;
  handle: string;
  mode: Ii1ShareMode;
  projectId?: string | null;
  stillIndex?: number | null;
  stampId?: string | null;
  stateId?: string | null;
  vaultHandle?: string | null;
  vaultSlug?: string | null;
  vaultVisibility?: string | null;
}): string {
  const base = publicWebShareOrigin(input.origin);
  const postPath = `/m/${encodeURIComponent(input.postId)}`;
  switch (input.mode) {
    case "playstrip":
      return `${base}${appendShareQuery(postPath, {
        view: "playstrip",
        i: input.stillIndex,
        stamp: input.stampId,
      })}`;
    case "process":
      return `${base}${appendShareQuery(postPath, {
        view: "process",
        i: input.stillIndex,
        stamp: input.stampId,
        state: input.stateId,
      })}`;
    case "vault": {
      const pid = input.projectId?.trim();
      if (!pid) return buildPostPermalink(base, input.handle, input.postId);
      const path = publicVaultDetailsHref({
        handle: input.vaultHandle ?? input.handle,
        vaultId: pid,
        slug: input.vaultSlug,
        visibility: input.vaultVisibility ?? "public",
      });
      return `${base}${path}`;
    }
    case "chronicle": {
      const pid = input.projectId?.trim();
      if (!pid) return buildPostPermalink(base, input.handle, input.postId);
      const path = publicVaultDetailsHref({
        handle: input.vaultHandle ?? input.handle,
        vaultId: pid,
        slug: input.vaultSlug,
        visibility: input.vaultVisibility ?? "public",
      });
      return `${base}${appendShareQuery(path, {
        tab: "chronicle",
        state: input.stateId,
      })}`;
    }
    default:
      return `${base}${appendShareQuery(postPath, {
        i: input.stillIndex,
        stamp: input.stampId,
      })}`;
  }
}

export function buildModeShareText(input: {
  origin: string;
  postId: string;
  handle: string;
  mode: Ii1ShareMode;
  projectId?: string | null;
  projectTitle?: string | null;
  caption?: string;
  stillIndex?: number | null;
  stampId?: string | null;
  stateId?: string | null;
  vaultHandle?: string | null;
  vaultSlug?: string | null;
  vaultVisibility?: string | null;
}): string {
  const permalink = buildShareUrl({
    origin: input.origin,
    postId: input.postId,
    handle: input.handle,
    mode: input.mode,
    projectId: input.projectId,
    stillIndex: input.stillIndex,
    stampId: input.stampId,
    stateId: input.stateId,
    vaultHandle: input.vaultHandle,
    vaultSlug: input.vaultSlug,
    vaultVisibility: input.vaultVisibility,
  });
  const base = buildOutgoingShareText({
    permalink,
    handle: input.handle,
    caption: input.caption,
  });
  const meta = II1_SHARE_MODES.find((m) => m.mode === input.mode);
  const surface = meta?.surfaceLabel ?? "II.I";
  if (input.mode === "vault" && input.projectTitle?.trim()) {
    return [base, `${surface}: ${input.projectTitle.trim()}`].join("\n\n");
  }
  if (input.mode === "chronicle" && input.projectTitle?.trim()) {
    return [base, `${surface}: ${input.projectTitle.trim()}`].join("\n\n");
  }
  if (input.mode !== "post") {
    return [base, surface].join("\n\n");
  }
  return base;
}
