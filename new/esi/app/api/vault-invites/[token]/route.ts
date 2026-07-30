import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import {
  acceptVaultInvite,
  getVaultInviteByToken,
} from "@/lib/db/vault-collaborator-invites";
import { getProfileByUserId } from "@/lib/db/profiles";
import { checkLandingRateLimit, clientIpKey } from "@/lib/analytics/landing-security";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const ip = clientIpKey(request);
  if (!checkLandingRateLimit(`vault-invite-preview:${ip}`, 60)) {
    return NextResponse.json({ error: "Too many requests. Try again shortly." }, { status: 429 });
  }

  const { token } = await params;
  const invite = await getVaultInviteByToken(token);
  if (!invite) {
    return NextResponse.json({ error: "Invite not found." }, { status: 404 });
  }

  const inviterProfile = await getProfileByUserId(invite.invited_by).catch(() => null);

  return NextResponse.json({
    ok: true,
    invite: {
      project_id: invite.project_id,
      project_title: invite.project_title,
      email: invite.email,
      role: invite.role,
      status: invite.status,
      expires_at: invite.expires_at,
      inviter: inviterProfile
        ? {
            handle: inviterProfile.handle,
            display_name: inviterProfile.display_name,
            avatar_url: inviterProfile.avatar_url,
          }
        : null,
    },
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ip = clientIpKey(request);
  if (!checkLandingRateLimit(`vault-invite-accept:${user.id}:${ip}`, 20)) {
    return NextResponse.json({ error: "Too many requests. Try again shortly." }, { status: 429 });
  }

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
