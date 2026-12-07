/**
 * Hosts where the Esi deployment follows the OS light/dark preference.
 * Server-only. Do not import this from a Client Component.
 * The Doud host list lives in lib/theme/doud-theme-client.ts and does not include these names.
 */

import {
  DOUD_MARKETING_HOST,
  ESI_BETA_PREVIEW_HOST,
  ESI_DEV_PREVIEW_HOST,
  ESI_II1_HOST,
  ESI_MARKETING_HOST,
  ESI_VAULT_HOST,
} from "@/lib/config/public-hosts";

export const ESI_OS_FOLLOW_HOSTS = [
  "localhost",
  "127.0.0.1",
  "esi-test.vercel.app",
  "esi-main.vercel.app",
  ESI_MARKETING_HOST,
  "www.esixvv.com",
  DOUD_MARKETING_HOST,
  "www.wedoudin.com",
  "tryesi.com",
  "www.tryesi.com",
  ESI_II1_HOST,
  ESI_VAULT_HOST,
  ESI_DEV_PREVIEW_HOST,
  ESI_BETA_PREVIEW_HOST,
] as const;
