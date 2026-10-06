import { canAccessBetaHub } from "@/lib/beta/hub-access";
import { userHoldsTeamSeat } from "@/lib/db/seat-memory";
import { userHasModelsProAccess } from "@/lib/models/access";

/** Dood installer: a paid team seat, beta hub, paid models, or staff/admin. */
export async function userHasDoodAccess(params: {
  userId: string | null | undefined;
  email: string | null | undefined;
}): Promise<boolean> {
  const [hub, models, seat] = await Promise.all([
    canAccessBetaHub({
      userId: params.userId ?? undefined,
      email: params.email,
    }),
    userHasModelsProAccess({
      userId: params.userId,
      email: params.email,
    }),
    userHoldsTeamSeat(params.userId),
  ]);
  return hub.ok || models.hasPro || models.isStaff || seat;
}
