/**
 * OOO scope tags — normalize layer/part tags from Echo chronicle payloads.
 * Host-agnostic: Rhino layers, Revit categories, Illustrator layers, etc.
 */

/** Normalize a layer or part name to a stable scope tag. */
export function normalizeScopeTag(raw: string | null | undefined): string | null {
  const trimmed = (raw ?? "").trim().toLowerCase();
  if (!trimmed) return null;
  const cleaned = trimmed
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 48);
  return cleaned || null;
}

function stringListFromUnknown(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .map((v) => v.trim());
}

/** Extract scope tags from an ooo_events payload or Core record metadata. */
export function scopeTagsFromPayload(payload: Record<string, unknown> | null | undefined): string[] {
  if (!payload) return [];

  const direct = stringListFromUnknown(payload.scope_tags);
  const fromLayers = stringListFromUnknown(payload.affected_layers)
    .map((l) => normalizeScopeTag(l))
    .filter((t): t is string => Boolean(t));

  const merged = [...direct, ...fromLayers]
    .map((t) => normalizeScopeTag(t))
    .filter((t): t is string => Boolean(t));

  return [...new Set(merged)];
}

/** Filter chronicle frames to those touching a scope tag (if scope set). */
export function frameMatchesScope(
  frame: { scopeTags?: string[] },
  scope: string | null | undefined,
): boolean {
  const want = normalizeScopeTag(scope);
  if (!want) return true;
  const tags = frame.scopeTags ?? [];
  if (tags.length === 0) return false;
  return tags.some((t) => t === want || t.includes(want) || want.includes(t));
}
