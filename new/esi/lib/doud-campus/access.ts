import { isFeatureEnabled } from "@/lib/features/flags";

export const DOUD_CAMPUS_FLAG = "doud_campus_beta";

/** Public page. A missing flag stays open. An off or staff ring can still close it. */
export async function doudCampusSurfaceOpen(email?: string | null): Promise<boolean> {
  try {
    const result = await isFeatureEnabled(DOUD_CAMPUS_FLAG, { email });
    if (result.reason === "unknown_flag") return true;
    return result.allowed;
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (process.env.NODE_ENV !== "production" && message.includes("SUPABASE_SERVICE_ROLE_KEY")) {
      return true;
    }
    throw error;
  }
}
