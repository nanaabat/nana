import { getCurrentUser } from "@/lib/auth/session";
import { buildOooSessionPayload } from "@/lib/ooo/session";
import { getLatestOooMomentForUser } from "@/lib/db/ooo-moments";

const NO_STORE = { "Cache-Control": "no-store" };

/** Echo dashboard card: subscription readiness + latest moment (never exposes tokens). */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ signed_in: false }, { status: 401, headers: NO_STORE });
  }

  try {
    const [session, latest] = await Promise.all([
      buildOooSessionPayload(user.id),
      getLatestOooMomentForUser(user.id).catch(() => null),
    ]);

    return Response.json(
      {
        signed_in: true,
        ready: session.ready,
        block_reason: session.block_reason ?? null,
        last_moment_at: latest?.recorded_at ?? null,
        last_moment_label: latest?.label ?? latest?.command ?? null,
      },
      { headers: NO_STORE }
    );
  } catch {
    return Response.json(
      {
        signed_in: true,
        ready: false,
        block_reason: "hosted_core_missing",
        last_moment_at: null,
        last_moment_label: null,
      },
      { headers: NO_STORE }
    );
  }
}
