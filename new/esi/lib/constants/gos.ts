/** Public GOS Core product constants. Marketing SKU is Individual Pro. */

import { PRO_MONTHLY_USD } from "@/lib/pricing/individual-plans";

/** List price for Pro / legacy GOS monthly (flat). */
export const GOS_CORE_MONTHLY_USD = PRO_MONTHLY_USD;

/** Legacy Stripe metadata key; new checkouts use `pro`. */
export const GOS_CORE_PRODUCT_KEY = "gos_core" as const;

export const GOS_CORE_CHECKOUT_SUCCESS_PATH = "/account/plan?checkout=success&product=pro";
export const GOS_CORE_CHECKOUT_CANCEL_PATH = "/account/plan?checkout=canceled&product=pro";

/** Optional terminal CLI setup (not required for Desk / Desktop). */
export const GOS_CLI_SETUP_PATH = "/gos/setup";
/** Legacy path; redirects to setup. */
export const GOS_CLI_DOWNLOAD_PATH = "/download/gos";
export const GOS_CLI_SETUP_API = "/api/gos/cli/setup";
export const GOS_CLI_CREDENTIALS_API = "/api/gos/cli/credentials";
export const GOS_CLI_DOWNLOAD_API = "/api/gos/cli/download";
export const GOS_CLI_ZIP_FILENAME = "esi-gos-cli.zip";
export const GOS_CLI_WIN_EXE_FILENAME = "gos.exe";
