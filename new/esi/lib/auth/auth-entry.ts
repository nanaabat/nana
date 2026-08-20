import { isReturningVisitor, RETURNING_VISITOR_COOKIE } from "@/lib/auth/returning-visitor";
import { authEntryPath } from "@/lib/auth/auth-entry-client";
import { cookies } from "next/headers";

export { authEntryPath, authEntryPathFromCookie } from "@/lib/auth/auth-entry-client";

export async function readReturningVisitor(): Promise<boolean> {
  const cookieStore = await cookies();
  return isReturningVisitor(cookieStore.get(RETURNING_VISITOR_COOKIE)?.value);
}

export async function authEntryPathForVisitor(next?: string | null): Promise<string> {
  return authEntryPath(next, await readReturningVisitor());
}
