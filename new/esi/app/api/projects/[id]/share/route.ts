import { NextResponse } from "next/server";
import { bumpProjectShareCount } from "@/lib/db/vault-engagement";

/** POST: bump public share count (anonymous ok for public vaults). */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Project ID required" }, { status: 400 });
  }
  try {
    const share_count = await bumpProjectShareCount(id);
    return NextResponse.json({ ok: true, share_count });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Share failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
