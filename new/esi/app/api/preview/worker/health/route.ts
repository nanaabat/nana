import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { spawnSyncSafe } from "@/lib/preview/spawn-sync";

function probeBinary(command: string, args: string[] = ["--version"]): { available: boolean; detail: string } {
  try {
    const r = spawnSyncSafe(command, args, {
      encoding: "utf8",
      windowsHide: true,
      timeout: 5000,
      maxBuffer: 1024 * 1024,
    });
    if (r.status === 0) {
      const out = String(r.stdout || r.stderr || "").trim();
      return { available: true, detail: out.slice(0, 240) || "ok" };
    }
    return {
      available: false,
      detail: String(r.stderr || r.stdout || `${command} exited ${r.status}`).trim().slice(0, 240),
    };
  } catch (e) {
    return {
      available: false,
      detail: e instanceof Error ? e.message.slice(0, 240) : String(e).slice(0, 240),
    };
  }
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const blenderCmd =
    process.env.BLENDER_PATH && process.env.BLENDER_PATH.trim() ? process.env.BLENDER_PATH.trim() : "blender";
  const blender = probeBinary(blenderCmd, ["--version"]);
  const magick = probeBinary("magick", ["-version"]);
  const gm = probeBinary("gm", ["version"]);

  return NextResponse.json({
    ok: true,
    adapters: {
      blender: { command: blenderCmd, ...blender },
      imagemagick: { command: "magick", ...magick },
      graphicsmagick: { command: "gm", ...gm },
    },
  });
}
