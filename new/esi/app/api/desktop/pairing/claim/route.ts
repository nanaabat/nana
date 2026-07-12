import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/db/server";
import { getCurrentUser } from "@/lib/auth/session";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { pairing_code?: string; device_name?: string; device_id?: string }
    | null;

  if (!body?.pairing_code) {
    return NextResponse.json({ error: "pairing_code is required" }, { status: 400 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const pairingCode = String(body.pairing_code);
  const deviceName = body.device_name ? String(body.device_name) : null;
  const deviceId = body.device_id ? String(body.device_id) : null;

  const supabase = await createSupabaseServerClient();

  const { data: session, error } = await supabase
    .from("desktop_pairing_sessions")
    .select("id, project_id, status, expires_at")
    .eq("owner_id", user.id)
    .eq("pairing_code", pairingCode)
    .maybeSingle();

  if (error) {
    console.error("[desktop/pairing/claim] select failed", error.message);
    return NextResponse.json(
      { error: "Failed to load pairing session" },
      { status: 500 }
    );
  }

  if (!session) {
    return NextResponse.json({ error: "Invalid or expired pairing code" }, { status: 401 });
  }

  if (session.status !== "pending") {
    return NextResponse.json({ error: "Pairing session not pending", status: session.status }, { status: 409 });
  }

  const expiresAt = new Date(session.expires_at).getTime();
  if (Number.isNaN(expiresAt) || expiresAt <= Date.now()) {
    return NextResponse.json({ error: "Pairing code expired" }, { status: 401 });
  }

  const nowIso = new Date().toISOString();

  const { error: updateError } = await supabase
    .from("desktop_pairing_sessions")
    .update({
      status: "claimed",
      device_name: deviceName,
      device_id: deviceId,
      claimed_at: nowIso,
      updated_at: nowIso,
    })
    .eq("id", session.id);

  if (updateError) {
    return NextResponse.json(
      { error: "Failed to claim pairing session", details: updateError.message },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    project_id: session.project_id,
    pairing_session_id: session.id,
  });
}

