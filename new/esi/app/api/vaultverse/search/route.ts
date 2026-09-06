import { jsonError, jsonOk } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import {
  listTrendingPublicVaults,
  listVerseDailyPublicVaults,
  searchVaultverse,
} from "@/lib/vaultverse/search";

/** Vaultverse: search people + public vaults, or trending / verse feeds when q empty. */
export async function GET(request: Request) {
  if (
    !assertPublicIntakeRateLimit({
      request,
      kind: "vaultverse-search",
      ipMaxPerMinute: 90,
    })
  ) {
    return jsonError(request, 429, {
      code: "rate_limited",
      message: "Too many requests",
    });
  }

  const url = new URL(request.url);
  const q = String(url.searchParams.get("q") || "").trim();
  const mode = String(url.searchParams.get("mode") || "search").trim();

  try {
    if (mode === "verse") {
      const vaults = await listVerseDailyPublicVaults(40);
      return jsonOk(request, { ok: true, users: [], vaults, mode: "verse" });
    }
    if (mode === "trending" || q.length < 1) {
      const vaults = await listTrendingPublicVaults(28);
      return jsonOk(request, { ok: true, users: [], vaults, mode: "trending" });
    }
    const result = await searchVaultverse(q, 28);
    return jsonOk(request, { ok: true, ...result, mode: "search" });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Search failed";
    return jsonError(request, 500, { code: "search_failed", message });
  }
}
