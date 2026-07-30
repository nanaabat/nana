import { env } from "@/config/env";

/** Soft floor so env override codes are not trivially guessable (e.g. "FREE"). */
export const MIN_ENV_COMPLIMENTARY_CODE_LENGTH = 12;

function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isStrongEnvComplimentaryCode(code: string): boolean {
  const normalized = normalizeCode(code);
  if (normalized.length < MIN_ENV_COMPLIMENTARY_CODE_LENGTH) return false;
  // Require structure beyond a short word: digit and/or hyphenated segments.
  if (!/\d/.test(normalized) && !normalized.includes("-")) return false;
  return true;
}

export function parseComplimentaryCodesFromEnv(): Set<string> {
  const raw = env.ESI_BETA_COMPLIMENTARY_CODES?.trim();
  if (!raw) return new Set();
  const out = new Set<string>();
  for (const part of raw.split(",")) {
    const normalized = normalizeCode(part);
    if (!normalized) continue;
    if (!isStrongEnvComplimentaryCode(normalized)) {
      console.warn(
        "[complimentary-codes] Ignoring weak ESI_BETA_COMPLIMENTARY_CODES entry (need length >= 12 with a digit or hyphen)"
      );
      continue;
    }
    out.add(normalized);
  }
  return out;
}

export function isEnvComplimentaryCode(code: string): boolean {
  const normalized = normalizeCode(code);
  if (!normalized) return false;
  return parseComplimentaryCodesFromEnv().has(normalized);
}
