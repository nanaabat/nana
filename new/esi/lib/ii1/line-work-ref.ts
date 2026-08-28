/**
 * Thin Time Machine attachment for shipped Lines: put a Chronicle / vault / post
 * path on the last line of the body. No extra DB columns; replies later can
 * quote the same way. Keeps public Lines out of the Explore photo feed.
 */

import { II1_LINE_MAX_CHARS, sanitizeLineBody } from "@/lib/ii1/shipped-lines";
import { linePermalink } from "@/lib/ii1/line-share";

export type LineWorkRefKind = "chronicle" | "vault" | "moment_post" | "line_fork";

const LINE_SHORT_RE =
  /^(?:https?:\/\/[^/\s]+)?\/([a-f0-9-]{36})\/?(?:\?[^\s#]*)?(?:#[^\s]*)?$/i;
const LINE_APP_RE =
  /^(?:https?:\/\/[^/\s]+)?(\/explore\/line\/l\/([a-f0-9-]{36}))\/?$/i;

export type LineWorkRef = {
  kind: LineWorkRefKind;
  /** App-relative path (may include query/hash). */
  path: string;
  id: string;
  caption: string;
};

const MOMENT_RE = /^(?:https?:\/\/[^/\s]+)?(\/m\/([a-zA-Z0-9_-]+))\/?$/i;
const VAULT_RE =
  /^(?:https?:\/\/[^/\s]+)?(\/u\/[^/\s]+\/vaults\/([a-zA-Z0-9_-]+))\/?$/i;
const PROFILE_VAULT_RE =
  /^(?:https?:\/\/[^/\s]+)?(\/u\/([^/\s]+)\/([^/?#\s]+))\/?$/i;
const PROJECT_RE =
  /^(?:https?:\/\/[^/\s]+)?(\/projects\/([a-zA-Z0-9_-]+)(?:\?[^\s#]*)?(?:#[^\s]*)?)$/i;

function matchWorkLine(line: string): Omit<LineWorkRef, "caption"> | null {
  const trimmed = line.trim();
  let m = trimmed.match(MOMENT_RE);
  if (m?.[1] && m[2]) {
    return { kind: "moment_post", path: m[1], id: m[2] };
  }
  m = trimmed.match(VAULT_RE);
  if (m?.[1] && m[2]) {
    return { kind: "vault", path: m[1], id: m[2] };
  }
  m = trimmed.match(PROFILE_VAULT_RE);
  if (m?.[1] && m[2] && m[3]) {
    const slug = m[3];
    if (slug !== "vaults" && slug !== "lines" && slug !== "posts") {
      return { kind: "vault", path: m[1], id: slug };
    }
  }
  m = trimmed.match(PROJECT_RE);
  if (m?.[1] && m[2]) {
    return { kind: "chronicle", path: m[1], id: m[2] };
  }
  m = trimmed.match(LINE_APP_RE);
  if (m?.[1] && m[2]) {
    return { kind: "line_fork", path: m[1], id: m[2] };
  }
  m = trimmed.match(LINE_SHORT_RE);
  if (m?.[1] && /^[a-f0-9-]{36}$/i.test(m[1])) {
    return { kind: "line_fork", path: `/${m[1]}`, id: m[1] };
  }
  return null;
}

/** Parse optional Chronicle / vault / II.I post pointer from a shipped Line body. */
export function parseLineWorkRef(body: string): LineWorkRef | null {
  const trimmed = sanitizeLineBody(body);
  if (!trimmed) return null;
  const lines = trimmed.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return null;

  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const hit = matchWorkLine(lines[i] ?? "");
    if (!hit) continue;
    const caption = lines.filter((_, idx) => idx !== i).join("\n").trim();
    return { ...hit, caption };
  }
  return null;
}

/** Vault/Chronicle work-ref id from a shipped Line body (for vault-visibility Lines). */
export function vaultProjectIdFromLineBody(body: string): string | null {
  const ref = parseLineWorkRef(body);
  if (!ref) return null;
  if (ref.kind === "chronicle" || ref.kind === "vault") {
    const id = String(ref.id || "").trim();
    return id || null;
  }
  return null;
}

export function workRefLabel(kind: LineWorkRefKind): string {
  if (kind === "moment_post") return "Process";
  if (kind === "vault") return "Vault";
  if (kind === "line_fork") return "Forked Line";
  return "Chronicle";
}

/** Short pill label for Line feed work embeds. */
export function workRefPill(kind: LineWorkRefKind): string {
  if (kind === "moment_post") return "On the wall";
  if (kind === "vault") return "In the vault";
  if (kind === "line_fork") return "Forked from";
  return "In Chronicle";
}

/** Trailing permalink for a forked Line (fits in body). */
export function formatLineForkRefBody(input: { text?: string; lineId: string; origin?: string }): string {
  const url = linePermalink(input.lineId, input.origin);
  const path = url.replace(/^https?:\/\/[^/]+/i, "");
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return formatLineAboutBody({ text: input.text, workPath: normalized });
}

/**
 * Prefill body: critic text + trailing work path (fits ≤280).
 * Empty critic still ships the path alone so the Line points at the work.
 */
export function formatLineAboutBody(input: {
  text?: string;
  workPath: string;
}): string {
  const path = input.workPath.trim().startsWith("/")
    ? input.workPath.trim()
    : `/${input.workPath.trim()}`;
  const text = sanitizeLineBody(input.text ?? "");
  if (!text) return path.slice(0, II1_LINE_MAX_CHARS);
  const room = II1_LINE_MAX_CHARS - path.length - 1;
  if (room < 1) return path.slice(0, II1_LINE_MAX_CHARS);
  const clipped = text.length > room ? text.slice(0, room).trimEnd() : text;
  return `${clipped}\n${path}`;
}

/** Deep link into Line → Yours surface with Drop composer prefilled. */
export function buildShipLineAboutHref(input: {
  projectId: string;
  projectTitle: string;
  momentLabel?: string;
  stateId?: string | null;
}): string {
  const id = String(input.projectId || "").trim();
  const hash = input.stateId ? `#state-${encodeURIComponent(String(input.stateId))}` : "";
  const workPath = id
    ? `/projects/${encodeURIComponent(id)}?tab=chronicle${hash}`
    : "/projects";
  const label = (input.momentLabel || input.projectTitle || "this work").trim();
  const seed = formatLineAboutBody({
    text: `About ${label}`,
    workPath,
  });
  const params = new URLSearchParams({
    surface: "yours",
    drop: "1",
    seed,
  });
  return `/explore/line?${params.toString()}`;
}

export function readShipLineSeedFromSearch(search: string | URLSearchParams): {
  openShip: boolean;
  seed: string;
} {
  const params =
    typeof search === "string" ? new URLSearchParams(search.replace(/^\?/, "")) : search;
  const openShip =
    params.get("ship") === "1" ||
    params.get("ship") === "true" ||
    params.get("drop") === "1" ||
    params.get("drop") === "true";
  const seedRaw = params.get("seed") ?? "";
  let seed = seedRaw;
  try {
    seed = decodeURIComponent(seedRaw);
  } catch {
    seed = seedRaw;
  }
  return { openShip, seed: seed.slice(0, II1_LINE_MAX_CHARS) };
}
