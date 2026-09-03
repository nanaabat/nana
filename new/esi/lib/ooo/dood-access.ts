import { canAccessBetaHub } from "@/lib/beta/hub-access";
import { userHasModelsProAccess } from "@/lib/models/access";

/** Dood installer: beta hub, paid models, or staff/admin. */
export async function userHasDoodAccess(params: {
  userId: string | null | undefined;
  email: string | null | undefined;
}): Promise<boolean> {
  const [hub, models] = await Promise.all([
    canAccessBetaHub({
      userId: params.userId ?? undefined,
      email: params.email,
    }),
    userHasModelsProAccess({
      userId: params.userId,
      email: params.email,
    }),
  ]);
  return hub.ok || models.hasPro || models.isStaff;
}
