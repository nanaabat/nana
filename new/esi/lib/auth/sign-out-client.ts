/** Browser Sign out: expire GoTrue cookies via the server route. */

export async function signOutFromBrowser(): Promise<void> {
  try {
    await fetch("/api/auth/sign-out", {
      method: "POST",
      credentials: "include",
    });
  } catch {
    /* still navigate away */
  }
}
