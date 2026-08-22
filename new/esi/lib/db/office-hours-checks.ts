/**
 * Seed / refresh Checks for GOS Office Hours (pull_requests without state merge plan).
 */

import { createSupabaseServerClient } from "@/lib/db/server";
import { officeHoursCheckSeed } from "@/lib/projects/office-hours-board";

export async function seedOfficeHoursChecks(prId: string, sheetKey: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.from("pull_request_checks").delete().eq("pull_request_id", prId);
  const rows = officeHoursCheckSeed(sheetKey).map((c) => ({
    pull_request_id: prId,
    check_name: c.check_name,
    status: c.status,
    severity: c.severity,
    summary: c.summary,
    details: { sheet_key: sheetKey, surface: "office_hours" },
  }));
  if (!rows.length) return;
  const { error } = await supabase.from("pull_request_checks").insert(rows);
  if (error && !/pull_request_checks|does not exist|relation/i.test(error.message)) {
    console.error("[office-hours-checks]", error.message);
  }
}
