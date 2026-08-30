import { buildOutgoingShareText, buildPostPermalink, publicWebShareOrigin } from "@/lib/social/share-links";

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

export function buildShareUrl(input: {
  origin: string;
  postId: string;
  handle: string;
  mode: Ii1ShareMode;
  projectId?: string | null;
}): string {
  const base = publicWebShareOrigin(input.origin);
  const postPath = `/m/${encodeURIComponent(input.postId)}`;
  switch (input.mode) {
    case "playstrip":
      return `${base}${postPath}?view=playstrip`;
    case "process":
      return `${base}${postPath}?view=process`;
    case "vault": {
      const pid = input.projectId?.trim();
      return pid ? `${base}/projects/${encodeURIComponent(pid)}` : buildPostPermalink(base, input.handle, input.postId);
    }
    case "chronicle": {
      const pid = input.projectId?.trim();
      return pid
        ? `${base}/projects/${encodeURIComponent(pid)}#chronicle`
        : buildPostPermalink(base, input.handle, input.postId);
    }
    default:
      return buildPostPermalink(base, input.handle, input.postId);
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
}): string {
  const permalink = buildShareUrl({
    origin: input.origin,
    postId: input.postId,
    handle: input.handle,
    mode: input.mode,
    projectId: input.projectId,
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

export function parseShareViewParam(raw: string | null | undefined): ShareViewPresentation {
  if (raw === "playstrip") return "playstrip";
  if (raw === "process") return "process";
  return "post";
}
