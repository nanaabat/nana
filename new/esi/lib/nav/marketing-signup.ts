/** Free account signup from marketing (no plan grid or checkout). */
export const MARKETING_FREE_SIGNUP_NEXT = "/welcome?next=/workspace";

export { DOUD_MODEL_WORLD_PATH as TAKE_BACK_YOUR_TIME_PATH } from "@/lib/doud/model-display";

/** Visible nav label for the Doud characteristics page. */
export const TAKE_BACK_YOUR_TIME_LABEL = "Take Your Time Back";
export const BECOME_A_DOUD_PATH = "/become-a-doud";

export function marketingSignupHref(next: string = MARKETING_FREE_SIGNUP_NEXT): string {
  return `/signup?${new URLSearchParams({ next }).toString()}`;
}

export function isWelcomeOnboardingNext(path: string | null | undefined): boolean {
  const value = path?.trim();
  if (!value) return false;
  return value === "/welcome" || value.startsWith("/welcome?");
}
