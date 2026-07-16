/** Public GOS Core product constants (not beta / no invite). */

/** List price for GOS Core monthly (Stripe Price should match). */
export const GOS_CORE_MONTHLY_USD = 10;

export const GOS_CORE_PRODUCT_KEY = "gos_core" as const;

export const GOS_CORE_CHECKOUT_SUCCESS_PATH = "/account/plan?checkout=success&product=gos";
export const GOS_CORE_CHECKOUT_CANCEL_PATH = "/account/plan?checkout=canceled&product=gos";

/** Optional Git-style CLI download (not required for Desk / Desktop). */
export const GOS_CLI_DOWNLOAD_PATH = "/download/gos";
export const GOS_CLI_DOWNLOAD_API = "/api/gos/cli/download";
export const GOS_CLI_ZIP_FILENAME = "esi-gos-cli.zip";
