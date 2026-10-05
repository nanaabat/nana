import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { searchProfilesByHandlePrefix } from "@/lib/db/profiles";
import { isImplementationProbeQuery } from "@/lib/security/ai-crawlers";

/** Authenticated handle typeahead for vault collaborator invite. */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(request.url);
  const q = String(url.searchParams.get("q") || "").trim();
  if (q.length < 1 || isImplementationProbeQuery(q)) {
    return NextResponse.json({ ok: true, users: [] });
  }

  try {
    const users = await searchProfilesByHandlePrefix(q, 8);
    return NextResponse.json({
      ok: true,
      users: users.filter((u) => u.user_id !== user.id),
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Search failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
