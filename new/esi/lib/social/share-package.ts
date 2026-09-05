/**
 * II.I SharePackage spine: one typed object, channel adapters for payload shape.
 * Process provenance (view / still / stamp / state / parent) is first-class.
 */

import { vaultChronicleOgImagePath } from "@/lib/chronicle/chronicle-share-landing";
import { linePermalink, lineShareImageUrl } from "@/lib/ii1/line-share";
import { publicVaultDetailsHref } from "@/lib/projects/public-vault-href";
import {
  encodeChainShare,
  type ChainShareKind,
} from "@/lib/social/chain-share";
import {
  buildOutgoingShareText,
  buildPostPermalink,
  publicWebShareOrigin,
} from "@/lib/social/share-links";
import {
  buildShareUrl,
  type Ii1ShareMode,
  type ShareViewPresentation,
} from "@/lib/social/share-modes";

export const SHARE_PACKAGE_KINDS = [
  "line",
  "post",
  "process",
  "playstrip",
  "vault",
  "chronicle",
  "seal",
  "profile_line",
  "profile_main",
] as const;

export type SharePackageKind = (typeof SHARE_PACKAGE_KINDS)[number];

export type ShareProcessProvenance = {
  view: ShareViewPresentation | "chronicle" | "vault";
  stillIndex?: number;
  stampId?: string;
  stateId?: string;
  parentId?: string;
};

export type SharePackageAuthor = {
  handle: string;
  displayName?: string;
  avatarUrl?: string | null;
};

export type SharePackage = {
  kind: SharePackageKind;
  id: string;
  author: SharePackageAuthor;
  caption?: string | null;
  title?: string | null;
  process?: ShareProcessProvenance;
  permalink: string;
  /** In-app path (no origin) for Chain cards and soft-nav. */
  inAppHref: string;
  ogImageUrl: string;
  cardImageUrl?: string;
  mediaUrl?: string | null;
  mediaIsVideo?: boolean;
  projectId?: string | null;
  projectTitle?: string | null;
  vaultHandle?: string | null;
  vaultSlug?: string | null;
  vaultVisibility?: string | null;
};

export type ShareAdapterName =
  | "ogLink"
  | "textLink"
  | "filesOnly"
  | "chainCard"
  | "quote";

export type OgLinkPayload = {
  adapter: "ogLink";
  url: string;
  title: string;
  text: string;
};

export type TextLinkPayload = {
  adapter: "textLink";
  url: string;
  text: string;
};

export type FilesOnlyPayload = {
  adapter: "filesOnly";
  /** Permalink already copied separately by callers. */
  url: string;
  text: string;
  mediaUrl: string | null;
};

export type ChainCardPayload = {
  adapter: "chainCard";
  body: string;
  kind: ChainShareKind;
};

export type QuotePayload = {
  adapter: "quote";
  parentId: string;
  permalink: string;
  caption: string;
};

export type ShareAdapterPayload =
  | OgLinkPayload
  | TextLinkPayload
  | FilesOnlyPayload
  | ChainCardPayload
  | QuotePayload;

function trimOrigin(origin?: string | null): string {
  return publicWebShareOrigin(origin);
}

function absolutePath(origin: string, path: string): string {
  const base = origin.replace(/\/$/, "");
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Map SharePackage kind → Chain share card kind. */
export function shareKindToChainKind(kind: SharePackageKind): ChainShareKind {
  switch (kind) {
    case "line":
    case "profile_line":
      return "line";
    case "vault":
      return "vault";
    case "chronicle":
    case "seal":
      return "chronicle";
    case "post":
    case "process":
    case "playstrip":
    case "profile_main":
    default:
      return "process";
  }
}

/** Share mode used by the Main sheet for this package. */
export function sharePackageToMode(pkg: SharePackage): Ii1ShareMode {
  switch (pkg.kind) {
    case "playstrip":
      return "playstrip";
    case "process":
      return "process";
    case "vault":
      return "vault";
    case "chronicle":
    case "seal":
      return "chronicle";
    default:
      return "post";
  }
}

function appendQuery(path: string, query: Record<string, string | number | undefined | null>): string {
  const [base, existing = ""] = path.split("?");
  const params = new URLSearchParams(existing);
  const ordered = ["view", "tab", "i", "stamp", "state"];
  for (const key of ordered) {
    const value = query[key];
    if (value == null || value === "") continue;
    params.set(key, String(value));
  }
  for (const [key, value] of Object.entries(query)) {
    if (ordered.includes(key)) continue;
    if (value == null || value === "") continue;
    params.set(key, String(value));
  }
  const q = params.toString();
  return q ? `${base}?${q}` : base;
}

/** Deepen an in-app `/m/{id}` path with process selectors. */
export function deepenMomentHref(
  postId: string,
  process?: ShareProcessProvenance | null,
): string {
  const id = encodeURIComponent(String(postId || "").trim());
  let path = `/m/${id}`;
  if (!process) return path;
  const view =
    process.view === "playstrip" || process.view === "process" ? process.view : undefined;
  path = appendQuery(path, {
    view,
    i: process.stillIndex != null && process.stillIndex >= 0 ? process.stillIndex : undefined,
    stamp: process.stampId?.trim() || undefined,
    state: process.stateId?.trim() || undefined,
  });
  return path;
}

export function buildPostSharePackage(input: {
  postId: string;
  handle: string;
  displayName?: string;
  avatarUrl?: string | null;
  caption?: string | null;
  mode?: Ii1ShareMode;
  projectId?: string | null;
  projectTitle?: string | null;
  mediaUrl?: string | null;
  mediaIsVideo?: boolean;
  stillIndex?: number;
  stampId?: string;
  stateId?: string;
  parentId?: string;
  vaultHandle?: string | null;
  vaultSlug?: string | null;
  vaultVisibility?: string | null;
  origin?: string | null;
}): SharePackage {
  const origin = trimOrigin(input.origin);
  const handle = String(input.handle || "")
    .replace(/^@/, "")
    .trim() || "ii1";
  const mode = input.mode ?? "post";
  const kind: SharePackageKind =
    mode === "playstrip"
      ? "playstrip"
      : mode === "process"
        ? "process"
        : mode === "vault"
          ? "vault"
          : mode === "chronicle"
            ? "chronicle"
            : "post";

  const process: ShareProcessProvenance = {
    view:
      mode === "playstrip"
        ? "playstrip"
        : mode === "process"
          ? "process"
          : mode === "chronicle"
            ? "chronicle"
            : mode === "vault"
              ? "vault"
              : "post",
    stillIndex: input.stillIndex,
    stampId: input.stampId?.trim() || undefined,
    stateId: input.stateId?.trim() || undefined,
    parentId: input.parentId?.trim() || undefined,
  };

  let inAppHref: string;
  let permalink: string;
  let ogImageUrl: string;
  let id = String(input.postId || "").trim();

  if (mode === "vault" && input.projectId?.trim()) {
    id = input.projectId.trim();
    inAppHref = publicVaultDetailsHref({
      handle: input.vaultHandle ?? handle,
      vaultId: id,
      slug: input.vaultSlug,
      visibility: input.vaultVisibility ?? "public",
    });
    permalink = absolutePath(origin, inAppHref);
    ogImageUrl = `${origin}/m/${encodeURIComponent(input.postId)}/opengraph-image`;
  } else if (mode === "chronicle" && input.projectId?.trim()) {
    id = input.stateId?.trim() || input.projectId.trim();
    const vaultPath = publicVaultDetailsHref({
      handle: input.vaultHandle ?? handle,
      vaultId: input.projectId.trim(),
      slug: input.vaultSlug,
      visibility: input.vaultVisibility ?? "public",
    });
    inAppHref = appendQuery(vaultPath, {
      tab: "chronicle",
      state: input.stateId?.trim() || undefined,
    });
    permalink = absolutePath(origin, inAppHref);
    ogImageUrl = `${origin}/m/${encodeURIComponent(input.postId)}/opengraph-image`;
  } else {
    inAppHref = deepenMomentHref(input.postId, process);
    permalink = buildShareUrl({
      origin,
      postId: input.postId,
      handle,
      mode,
      projectId: input.projectId,
      stillIndex: input.stillIndex,
      stampId: input.stampId,
      stateId: input.stateId,
      vaultHandle: input.vaultHandle ?? handle,
      vaultSlug: input.vaultSlug,
      vaultVisibility: input.vaultVisibility,
    });
    const ogParams = new URLSearchParams();
    if (process.view === "playstrip" || process.view === "process") {
      ogParams.set("view", process.view);
    }
    if (process.stillIndex != null && process.stillIndex >= 0) {
      ogParams.set("i", String(process.stillIndex));
    }
    if (process.stampId) ogParams.set("stamp", process.stampId);
    const ogQ = ogParams.toString();
    ogImageUrl = `${origin}/m/${encodeURIComponent(input.postId)}/opengraph-image${ogQ ? `?${ogQ}` : ""}`;
  }

  return {
    kind,
    id,
    author: {
      handle,
      displayName: input.displayName,
      avatarUrl: input.avatarUrl,
    },
    caption: input.caption ?? null,
    title: input.projectTitle ?? input.caption ?? null,
    process,
    permalink,
    inAppHref,
    ogImageUrl,
    mediaUrl: input.mediaUrl,
    mediaIsVideo: input.mediaIsVideo,
    projectId: input.projectId,
    projectTitle: input.projectTitle,
    vaultHandle: input.vaultHandle,
    vaultSlug: input.vaultSlug,
    vaultVisibility: input.vaultVisibility,
  };
}

export function buildLineSharePackage(input: {
  lineId: string;
  body: string;
  handle?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  parentId?: string | null;
  rootLineId?: string | null;
  workPostId?: string | null;
  workMediaUrl?: string | null;
  origin?: string | null;
}): SharePackage {
  const origin = trimOrigin(input.origin);
  const handle = String(input.handle || "")
    .replace(/^@/, "")
    .trim();
  const permalink = linePermalink(input.lineId, origin);
  const inAppHref = `/explore/line?line=${encodeURIComponent(input.lineId)}`;
  const process: ShareProcessProvenance | undefined = input.parentId?.trim()
    ? { view: "post", parentId: input.parentId.trim() }
    : input.workPostId?.trim()
      ? { view: "process" }
      : undefined;

  return {
    kind: "line",
    id: input.lineId,
    author: {
      handle: handle || "ii1",
      displayName: input.displayName ?? undefined,
      avatarUrl: input.avatarUrl,
    },
    caption: input.body,
    title: input.body.slice(0, 160),
    process,
    permalink,
    inAppHref,
    ogImageUrl: `${origin}/explore/line/l/${encodeURIComponent(input.lineId)}/opengraph-image`,
    cardImageUrl: lineShareImageUrl(input.lineId, "wide", input.origin ?? undefined),
    mediaUrl: input.workMediaUrl ?? lineShareImageUrl(input.lineId, "wide", input.origin ?? undefined),
  };
}

export function buildVaultSharePackage(input: {
  vaultId: string;
  handle: string;
  slug?: string | null;
  visibility?: string | null;
  title?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  stateId?: string | null;
  origin?: string | null;
}): SharePackage {
  const origin = trimOrigin(input.origin);
  const handle = String(input.handle || "")
    .replace(/^@/, "")
    .trim();
  const path = publicVaultDetailsHref({
    handle,
    vaultId: input.vaultId,
    slug: input.slug,
    visibility: input.visibility ?? "public",
  });
  const inAppHref = appendQuery(path, {
    tab: input.stateId ? "chronicle" : undefined,
    state: input.stateId?.trim() || undefined,
  });
  return {
    kind: input.stateId ? "chronicle" : "vault",
    id: input.stateId?.trim() || input.vaultId,
    author: {
      handle: handle || "ii1",
      displayName: input.displayName ?? undefined,
      avatarUrl: input.avatarUrl,
    },
    caption: input.title,
    title: input.title,
    process: {
      view: input.stateId ? "chronicle" : "vault",
      stateId: input.stateId?.trim() || undefined,
    },
    permalink: absolutePath(origin, inAppHref),
    inAppHref,
    ogImageUrl: absolutePath(
      origin,
      vaultChronicleOgImagePath({
        handle,
        slug: input.slug,
        vaultId: input.vaultId,
        stateId: input.stateId,
      }),
    ),
    projectId: input.vaultId,
    projectTitle: input.title,
    vaultHandle: handle,
    vaultSlug: input.slug,
    vaultVisibility: input.visibility,
  };
}

export function buildChronicleSharePackage(input: {
  vaultId: string;
  stateId: string;
  handle: string;
  slug?: string | null;
  visibility?: string | null;
  title?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  sealId?: string | null;
  origin?: string | null;
}): SharePackage {
  const pkg = buildVaultSharePackage({
    ...input,
    stateId: input.stateId,
  });
  if (input.sealId?.trim()) {
    return {
      ...pkg,
      kind: "seal",
      process: {
        view: "chronicle",
        stateId: input.stateId,
        parentId: input.sealId.trim(),
      },
    };
  }
  return { ...pkg, kind: "chronicle" };
}

export function buildProfileSharePackage(input: {
  handle: string;
  surface: "line" | "main";
  displayName?: string | null;
  avatarUrl?: string | null;
  origin?: string | null;
}): SharePackage {
  const origin = trimOrigin(input.origin);
  const handle = String(input.handle || "")
    .replace(/^@/, "")
    .trim();
  const inAppHref =
    input.surface === "line"
      ? `/explore/line?surface=yours&handle=${encodeURIComponent(handle)}`
      : `/u/${encodeURIComponent(handle)}`;
  return {
    kind: input.surface === "line" ? "profile_line" : "profile_main",
    id: handle,
    author: {
      handle,
      displayName: input.displayName ?? undefined,
      avatarUrl: input.avatarUrl,
    },
    caption: input.displayName || `@${handle}`,
    title: `@${handle}`,
    permalink: absolutePath(origin, inAppHref),
    inAppHref,
    ogImageUrl: absolutePath(origin, `${inAppHref}/opengraph-image`),
  };
}

/** Adapter: OG-capable link apps (X, iMessage, LinkedIn). */
export function adaptOgLink(pkg: SharePackage): OgLinkPayload {
  const title =
    pkg.title?.trim() ||
    (pkg.author.handle ? `@${pkg.author.handle} on II.I` : "II.I");
  const text = buildOutgoingShareText({
    permalink: pkg.permalink,
    handle: pkg.author.handle,
    caption: pkg.caption ?? undefined,
  });
  return { adapter: "ogLink", url: pkg.permalink, title, text };
}

/** Adapter: caption + permalink (WhatsApp, SMS). */
export function adaptTextLink(pkg: SharePackage): TextLinkPayload {
  const text = buildOutgoingShareText({
    permalink: pkg.permalink,
    handle: pkg.author.handle,
    caption: pkg.caption ?? undefined,
  });
  return { adapter: "textLink", url: pkg.permalink, text };
}

/** Adapter: files-only channels (IG / TikTok). Link is copied separately. */
export function adaptFilesOnly(pkg: SharePackage): FilesOnlyPayload {
  const text = buildOutgoingShareText({
    permalink: pkg.permalink,
    handle: pkg.author.handle,
    caption: pkg.caption ?? undefined,
  });
  return {
    adapter: "filesOnly",
    url: pkg.permalink,
    text,
    mediaUrl: pkg.mediaUrl?.trim() || pkg.cardImageUrl?.trim() || null,
  };
}

/** Adapter: II.I Chains structured card body. */
export function adaptChainCard(pkg: SharePackage): ChainCardPayload {
  const kind = shareKindToChainKind(pkg.kind);
  const body = encodeChainShare({
    kind,
    id: pkg.id,
    href: pkg.inAppHref,
    caption: pkg.caption ?? undefined,
    title: pkg.title ?? undefined,
    handle: pkg.author.handle,
    authorName: pkg.author.displayName,
    avatarUrl: pkg.author.avatarUrl ?? undefined,
    mediaUrl: pkg.mediaUrl ?? pkg.cardImageUrl ?? undefined,
    mediaIsVideo: pkg.mediaIsVideo,
    view: pkg.process?.view,
    stillIndex: pkg.process?.stillIndex,
    stampId: pkg.process?.stampId,
    stateId: pkg.process?.stateId,
    parentId: pkg.process?.parentId,
  });
  return { adapter: "chainCard", body, kind };
}

/** Adapter: quote / fork parent pointer. */
export function adaptQuote(pkg: SharePackage): QuotePayload {
  const parentId =
    pkg.process?.parentId?.trim() ||
    (pkg.kind === "line" || pkg.kind === "post" ? pkg.id : pkg.id);
  return {
    adapter: "quote",
    parentId,
    permalink: pkg.permalink,
    caption: String(pkg.caption || "").trim(),
  };
}

export function adaptSharePackage(
  pkg: SharePackage,
  adapter: ShareAdapterName,
): ShareAdapterPayload {
  switch (adapter) {
    case "ogLink":
      return adaptOgLink(pkg);
    case "textLink":
      return adaptTextLink(pkg);
    case "filesOnly":
      return adaptFilesOnly(pkg);
    case "chainCard":
      return adaptChainCard(pkg);
    case "quote":
      return adaptQuote(pkg);
    default:
      return adaptTextLink(pkg);
  }
}

/** Fallback post permalink helper (tests / callers without a full package). */
export function postPermalinkForShare(postId: string, origin?: string | null): string {
  return buildPostPermalink(trimOrigin(origin), "", postId);
}
