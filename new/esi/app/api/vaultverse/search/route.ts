import { jsonError, jsonOk } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { getCurrentUser } from "@/lib/auth/session";
import {
  listTrendingPublicVaults,
  listVerseFeedPosts,
  searchVaultverse,
} from "@/lib/vaultverse/search";
import { normalizeVaultWorld, VAULT_WORLD_IDS } from "@/lib/projects/vault-engagement";
import { isImplementationProbeQuery } from "@/lib/security/ai-crawlers";

/** Vous: search people + public vaults, or trending / verse feeds when q empty. */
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
  if (isImplementationProbeQuery(q)) {
    return jsonOk(request, { ok: true, users: [], vaults: [], mode: "search", world: "all" });
  }
  const mode = String(url.searchParams.get("mode") || "search").trim();
  const worldRaw = String(url.searchParams.get("world") || "all").trim().toLowerCase();
  const world =
    worldRaw === "all"
      ? "all"
      : normalizeVaultWorld(worldRaw) ??
        ((VAULT_WORLD_IDS as readonly string[]).includes(worldRaw)
          ? (worldRaw as (typeof VAULT_WORLD_IDS)[number])
          : "all");

  try {
    if (mode === "verse") {
      const user = await getCurrentUser();
      const rawOffset = Number(url.searchParams.get("offset") || 0);
      const offset = Number.isSafeInteger(rawOffset) && rawOffset >= 0 ? rawOffset : 0;
      const pageSize = 24;
      const posts = await listVerseFeedPosts(pageSize + 1, user?.id ?? null, offset);
      return jsonOk(request, { ok: true, users: [], vaults: [], posts: posts.slice(0, pageSize),
        nextOffset: posts.length > pageSize ? offset + pageSize : null, mode: "verse" });
    }
    if (q.length >= 1 && mode !== "trending" && mode !== "pills" && mode !== "explore") {
      const result = await searchVaultverse(q, 28);
      const vaults =
        world === "all"
          ? result.vaults
          : result.vaults.filter((v) => normalizeVaultWorld(v.vault_world) === world);
      return jsonOk(request, { ok: true, users: result.users, vaults, mode: "search", world });
    }
    const pileMode =
      mode === "explore" || mode === "pills" || mode === "trending" ? mode : "trending";
    const vaults = await listTrendingPublicVaults(48, world, pileMode);
    return jsonOk(request, { ok: true, users: [], vaults, mode: pileMode, world });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Search failed";
    return jsonError(request, 500, { code: "search_failed", message });
  }
}

