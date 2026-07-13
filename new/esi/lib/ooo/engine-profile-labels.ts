import type { OooEngineProfile } from "@/lib/ooo/engine-profiles";

/** Compact bezel readout (mono dial). */
export function engineProfileDialLabel(profile: OooEngineProfile): string {
  if (profile.id.includes("merge-classic")) return "MERGE";
  if (profile.id.startsWith("OOO-ECHO") || profile.bundle_code === "OOO-ECHO") {
    return "MVP 1";
  }
  const trimmed = profile.label.replace(/^OOO\s+/i, "").trim();
  return trimmed.length > 12 ? `${trimmed.slice(0, 10)}…` : trimmed.toUpperCase();
}

/** Trigger label — full product name, truncated in tight layouts via CSS. */
export function engineProfileTriggerLabel(profile: OooEngineProfile): string {
  return profile.label;
}

/** Secondary line in the engine menu list. */
export function engineProfileMenuDescription(profile: OooEngineProfile): string {
  return profile.description || profile.formula;
}

/** Bundle pin shown as mono chip in the menu. */
export function engineProfileBundleChip(profile: OooEngineProfile): string {
  const rev = profile.bundle_revision > 1 ? `-r${profile.bundle_revision}` : "-r1";
  const code = profile.bundle_code.replace(/^OOO-/, "");
  if (profile.id.includes("@")) {
    const variant = profile.id.split("@")[1]?.replace(/-/g, " ") ?? "variant";
    return `${code}${rev} · ${variant}`;
  }
  return `${code}${rev}`;
}

/** Hover / aria description for engine rows. */
export function engineProfileDialTitle(profile: OooEngineProfile): string {
  return profile.description ? `${profile.label} — ${profile.description}` : profile.label;
}
