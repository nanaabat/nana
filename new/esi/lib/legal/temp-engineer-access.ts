import { getCurrentUser } from "@/lib/auth/session";
import {
  getOpenTempEngineerByEmail,
  isTempEngineerAccessLive,
  type TempEngineerAccessRow,
} from "@/lib/db/temporary-engineer-access";

export type TempEngineerPortalAccess =
  | { ok: true; row: TempEngineerAccessRow; live: boolean }
  | { ok: false; reason: "not_signed_in" | "no_invite" | "terminated" | "expired" };

/** Engineer portal: signed-in invitee only. Never grants Admin OS. */
export async function getTempEngineerPortalAccess(
  email?: string | null,
): Promise<TempEngineerPortalAccess> {
  let resolvedEmail = email?.trim().toLowerCase() || null;
  if (!resolvedEmail) {
    const user = await getCurrentUser();
    resolvedEmail = user?.email?.trim().toLowerCase() || null;
  }
  if (!resolvedEmail) return { ok: false, reason: "not_signed_in" };

  const row = await getOpenTempEngineerByEmail(resolvedEmail);
  if (!row) return { ok: false, reason: "no_invite" };
  if (row.status === "terminated") return { ok: false, reason: "terminated" };

  const live = isTempEngineerAccessLive(row);
  if (row.status === "active" && !live) {
    return { ok: false, reason: "expired" };
  }
  return { ok: true, row, live };
}
