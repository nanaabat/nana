import { getCurrentUser } from "@/lib/auth/session";
import { getProfileByUserId } from "@/lib/db/profiles";
import { listStudioChronicleForUser } from "@/lib/db/states";
import { isDatabaseSetupErrorMessage } from "@/lib/utils/db-setup";
import { NextResponse } from "next/server";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [vaults, profile] = await Promise.all([
      listStudioChronicleForUser(user),
      getProfileByUserId(user.id),
    ]);
    return NextResponse.json({
      vaults,
      creatorHandle: profile?.handle?.trim() || null,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to load studio Chronicle";
    if (isDatabaseSetupErrorMessage(message)) {
      return NextResponse.json({ error: message, code: "db_setup" }, { status: 503 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
