import { defineCloudflareConfig } from "@opennextjs/cloudflare";

/**
 * Static marketing pages do not need an R2 incremental cache on the first
 * wedoudin Worker. Add the R2 override later if ISR or on-demand revalidation
 * is required.
 */
export default defineCloudflareConfig();
