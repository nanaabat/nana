import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { parseJsonBody, gosDeniedResponse } from "@/lib/gos/http";
import { planGosChunks } from "@/lib/gos/chunk";
import { assertGosSheetWithinPlan, requireGosWriteAccess } from "@/lib/gos/access";
import { resolvePlanForUser } from "@/lib/billing/resolve-plan";

/** POST /api/gos/plan — how to chunk a CAD sheet before hashing/upload. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  const access = await requireGosWriteAccess({ userId: user?.id, email: user?.email });
  if (!access.ok) return gosDeniedResponse(access);

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  try {
    const totalSize = Number(parsed.body.total_size ?? 0);
    const plan = await resolvePlanForUser(user!.id, user!.email);
    assertGosSheetWithinPlan(plan, totalSize);

    const chunkBytes = parsed.body.chunk_bytes != null ? Number(parsed.body.chunk_bytes) : undefined;
    const planned = planGosChunks(totalSize, {
      chunkBytes: Number.isFinite(chunkBytes as number) ? (chunkBytes as number) : undefined,
    });

    return NextResponse.json({
      ok: true,
      total_size: totalSize,
      chunk_size: planned.chunk_size,
      chunks: planned.chunks,
      hint: "Hash each slice, POST /api/gos/pieces/has|presign|complete, then /api/gos/seal",
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Plan failed" },
      { status: 400 }
    );
  }
}
