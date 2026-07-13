/** Tokenize Echo chronicle for ORWD pattern learning (v0 labels + v1 CAD change-summary). */

import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import { normalizeCadHostTool } from "@/lib/ooo/cad-host";

const CHANGE_CLASSES = new Set([
  "CREATED",
  "REMOVED",
  "MOVED",
  "RESIZED",
  "DEFORMED",
  "RETOPOLOGIZED",
  "REPLACED",
  "MATERIAL_ONLY",
  "RELATION_ONLY",
  "MOVED_DEFORMED",
]);

const CHANNELS = new Set(["spatial", "geometry", "material", "relation"]);

/** v0 — first word of Echo label (Move, ExtrudeCrv, …). */
export function actionTokenFromLabel(label: string): string | null {
  const trimmed = label.trim();
  for (const prefix of ["[saved] ", "[fork] ", "[branch start] "]) {
    if (trimmed.startsWith(prefix)) return actionTokenFromLabel(trimmed.slice(prefix.length));
  }
  const paren = trimmed.indexOf("(");
  const head = (paren > 0 ? trimmed.slice(0, paren) : trimmed).trim();
  if (!head) return null;
  const token = head.split(/\s+/)[0]?.toLowerCase() ?? null;
  if (!token || token.length < 2) return null;
  return token;
}

/** @deprecated Prefer normalizeCadHostTool from cad-host — kept for ORWD call sites. */
export function normalizeHostTool(tool: string | null | undefined): string {
  return normalizeCadHostTool(tool);
}

export function normalizeChangeClass(raw: string): string | null {
  const c = raw.trim().toUpperCase().replace(/\s+/g, "_");
  if (CHANGE_CLASSES.has(c)) return c;
  return null;
}

export function normalizeChannel(raw: string): string | null {
  const c = raw.trim().toLowerCase();
  if (CHANNELS.has(c)) return c;
  return null;
}

/**
 * v1 CAD token: `tool:ChangeClass:primaryChannel`
 * Example: `rhino:MOVED:spatial`, `illustrator:CREATED:geometry`
 */
export function cadTokenFromFrame(frame: PublicChronicleFrame): string | null {
  const tool = normalizeHostTool(frame.tool);
  const classes = (frame.changeClasses ?? [])
    .map(normalizeChangeClass)
    .filter((c): c is string => Boolean(c));
  const channels = (frame.channels ?? [])
    .map(normalizeChannel)
    .filter((c): c is string => Boolean(c));

  if (classes.length === 0) {
    // Infer a weak class from label when Echo has not synced change_summary yet.
    const verb = actionTokenFromLabel(frame.label);
    if (!verb) return null;
    const inferred = inferChangeClassFromVerb(verb);
    if (!inferred) return null;
    const channel = channels[0] ?? defaultChannelForClass(inferred);
    return `${tool}:${inferred}:${channel}`;
  }

  const primaryClass = classes[0]!;
  const channel = channels[0] ?? defaultChannelForClass(primaryClass);
  return `${tool}:${primaryClass}:${channel}`;
}

export function parseCadToken(token: string): {
  tool: string;
  changeClass: string;
  channel: string;
} | null {
  const parts = token.split(":");
  if (parts.length < 3) return null;
  const [tool, changeClass, channel] = parts;
  if (!tool || !changeClass || !channel) return null;
  return { tool, changeClass, channel };
}

function inferChangeClassFromVerb(verb: string): string | null {
  const v = verb.toLowerCase();
  if (v.includes("move") || v.includes("transform") || v.includes("rotate") || v.includes("scale"))
    return "MOVED";
  if (v.includes("extrude") || v.includes("boolean") || v.includes("create") || v.includes("add"))
    return "CREATED";
  if (v.includes("delete") || v.includes("remove") || v.includes("erase")) return "REMOVED";
  if (v.includes("color") || v.includes("material") || v.includes("layer")) return "MATERIAL_ONLY";
  if (v.includes("rebuild") || v.includes("reshape") || v.includes("edit")) return "REPLACED";
  return null;
}

function defaultChannelForClass(changeClass: string): string {
  switch (changeClass) {
    case "MOVED":
    case "MOVED_DEFORMED":
      return "spatial";
    case "MATERIAL_ONLY":
      return "material";
    case "RELATION_ONLY":
      return "relation";
    default:
      return "geometry";
  }
}

export function humanizeCadToken(token: string): string {
  const parsed = parseCadToken(token);
  if (!parsed) return token;
  return `${parsed.changeClass.toLowerCase().replace(/_/g, " ")} on ${parsed.tool} (${parsed.channel})`;
}
