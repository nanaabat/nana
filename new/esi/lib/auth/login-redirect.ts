import { headers } from "next/headers";
import { sanitizeLoginNext } from "@/lib/auth/login-next-cookie";

const DEFAULT_APP_DEST = "/studio";

/** Path the user tried to open before login (set by proxy). Prefer full path+query. */
export async function requestedAppPath(): Promise<string> {
  const headerStore = await headers();
  return (
    sanitizeLoginNext(headerStore.get("x-esi-next")) ??
    sanitizeLoginNext(headerStore.get("x-pathname")) ??
    DEFAULT_APP_DEST
  );
}
