import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import {
  acceptVaultInvite,
  getVaultInviteByToken,
} from "@/lib/db/vault-collaborator-invites";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const invite = await getVaultInviteByToken(token);
  if (!invite) {
    return NextResponse.json({ error: "Invite not found." }, { status: 404 });
  }

  return NextResponse.json({
    ok: true,
    invite: {
      project_id: invite.project_id,
      project_title: invite.project_title,
      email: invite.email,
      role: invite.role,
      status: invite.status,
      expires_at: invite.expires_at,
    },
  });
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { token } = await params;
  try {
    const { invite, first_clone } = await acceptVaultInvite({
      token,
      userId: user.id,
      userEmail: user.email,
    });
    return NextResponse.json({
      ok: true,
      invite: {
        project_id: invite.project_id,
        email: invite.email,
        role: invite.role,
        status: invite.status,
      },
      first_clone,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to accept invite";
    const status = /sign in as|not found|expired|no longer valid/i.test(message) ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
