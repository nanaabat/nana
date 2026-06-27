import { env } from "@/config/env";

function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function parseComplimentaryCodesFromEnv(): Set<string> {
  const raw = env.ESI_BETA_COMPLIMENTARY_CODES?.trim();
  if (!raw) return new Set();
  return new Set(
    raw
      .split(",")
      .map((part) => normalizeCode(part))
      .filter(Boolean)
  );
}

export function isEnvComplimentaryCode(code: string): boolean {
  const normalized = normalizeCode(code);
  if (!normalized) return false;
  return parseComplimentaryCodesFromEnv().has(normalized);
}
