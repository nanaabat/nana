/** Public GOS Core product constants (not beta / no invite). */

/** List price for GOS Core monthly (Stripe Price should match). */
export const GOS_CORE_MONTHLY_USD = 10;

export const GOS_CORE_PRODUCT_KEY = "gos_core" as const;

export const GOS_CORE_CHECKOUT_SUCCESS_PATH = "/account/plan?checkout=success&product=gos";
export const GOS_CORE_CHECKOUT_CANCEL_PATH = "/account/plan?checkout=canceled&product=gos";

/** Optional terminal CLI setup (not required for Desk / Desktop). */
export const GOS_CLI_SETUP_PATH = "/gos/setup";
/** Legacy path; redirects to setup. */
export const GOS_CLI_DOWNLOAD_PATH = "/download/gos";
export const GOS_CLI_SETUP_API = "/api/gos/cli/setup";
export const GOS_CLI_CREDENTIALS_API = "/api/gos/cli/credentials";
export const GOS_CLI_DOWNLOAD_API = "/api/gos/cli/download";
export const GOS_CLI_ZIP_FILENAME = "esi-gos-cli.zip";
export const GOS_CLI_WIN_EXE_FILENAME = "gos.exe";
