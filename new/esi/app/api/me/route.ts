import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { ownerSlugFromEmail, ownerSlugFromUserMetadata } from "@/lib/utils/slug";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const fromMeta = ownerSlugFromUserMetadata(
    user.user_metadata as Record<string, unknown> | undefined
  );
  const ownerHandle = fromMeta !== "user" ? fromMeta : ownerSlugFromEmail(user.email);

  return NextResponse.json({
    ownerHandle,
    email: user.email ?? "",
    displayName:
      (user.user_metadata as { name?: string; full_name?: string })?.name ??
      (user.user_metadata as { full_name?: string })?.full_name ??
      user.email ??
      "Account",
  });
}
