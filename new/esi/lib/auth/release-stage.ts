import {
  ESI_BETA_PREVIEW_HOST,
  ESI_DEV_PREVIEW_HOST,
  ESI_DEV_PREVIEW_WEB_URL,
  ESI_II1_HOST,
  ESI_MAIN_WEB_URL,
  ESI_TEST_WEB_URL,
} from "@/lib/config/public-hosts";

export type EsiReleaseStage = "developer" | "admin-beta" | "production";

export function hostReleaseStage(host: string | null | undefined): EsiReleaseStage | null {
  if (!host) return null;
  const h = host.split(":")[0].toLowerCase();
  if (h === ESI_BETA_PREVIEW_HOST) return "admin-beta";
  if (h === ESI_DEV_PREVIEW_HOST || h === "esi-test.vercel.app") return "developer";
  if (
    h === "esixvv.com" ||
    h === "www.esixvv.com" ||
    h === "tryesi.com" ||
    h === "www.tryesi.com" ||
    h === ESI_II1_HOST ||
    h === "esi-main.vercel.app"
  ) {
    return "production";
  }
  if (h.startsWith("esi-test-git-")) return "developer";
  if (h.startsWith("esi-main-git-")) return "admin-beta";
  return null;
}

export function isAdminBetaHost(host: string | null | undefined): boolean {
  return hostReleaseStage(host) === "admin-beta";
}

export function isDeveloperStageHost(host: string | null | undefined): boolean {
  return hostReleaseStage(host) === "developer";
}

export const RELEASE_STAGE_URLS = {
  developer: ESI_DEV_PREVIEW_WEB_URL,
  test: ESI_TEST_WEB_URL,
  adminBeta: `https://${ESI_BETA_PREVIEW_HOST}`,
  production: ESI_MAIN_WEB_URL,
} as const;
