import {
  clearPendingIi1Handle,
  readPendingIi1Handle,
  setRememberedIi1Handle,
} from "@/lib/auth/ii1-handle-cookie";
import {
  isProfileHandleAvailable,
  isValidProfileHandle,
  updateProfileForUser,
} from "@/lib/db/profiles";

/** Apply the welcome Sign up handle after the account exists. */
export async function applyPendingIi1Handle(userId: string): Promise<string | null> {
  const pending = await readPendingIi1Handle();
  await clearPendingIi1Handle();
  if (!pending || !isValidProfileHandle(pending)) return null;
  const free = await isProfileHandleAvailable(pending, userId);
  if (!free) return null;
  // Handle only. Names / birthday / country finish on Welcome onboarding.
  await updateProfileForUser(userId, {
    handle: pending,
    onboarding_complete: false,
  });
  await setRememberedIi1Handle(pending);
  return pending;
}
