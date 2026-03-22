import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { navUserPayloadFromUser } from "@/lib/auth/nav-user";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json(navUserPayloadFromUser(user));
}
