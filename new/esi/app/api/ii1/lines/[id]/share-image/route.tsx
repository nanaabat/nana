import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";
import { getShippedLineById } from "@/lib/db/ii1-lines";
import { getProfileByUserId } from "@/lib/db/profiles";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

function shareCardJsx(input: { name: string; body: string; story: boolean }) {
  const isStory = input.story;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: isStory ? 72 : 48,
        background: "linear-gradient(165deg, #0f0f12 0%, #1a1a22 55%, #121218 100%)",
        color: "#f4f4f8",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <div
          style={{
            fontSize: isStory ? 28 : 22,
            fontWeight: 800,
            letterSpacing: 4,
            padding: "10px 18px",
            border: "2px solid #f4f4f8",
            borderRadius: 10,
          }}
        >
          LINE
        </div>
        <div style={{ fontSize: isStory ? 26 : 22, opacity: 0.8 }}>II.I</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: isStory ? 28 : 16 }}>
        <div style={{ fontSize: isStory ? 44 : 34, fontWeight: 700 }}>{input.name}</div>
        <div
          style={{
            fontSize: isStory ? 52 : 38,
            lineHeight: 1.32,
            fontWeight: 500,
            maxHeight: isStory ? 720 : 280,
            overflow: "hidden",
          }}
        >
          {input.body}
        </div>
      </div>
      <div style={{ fontSize: isStory ? 28 : 22, opacity: 0.7 }}>tryesi.com · Line Lane</div>
    </div>
  );
}

export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const url = new URL(request.url);
  const story = url.searchParams.get("format") === "story";
  const size = story ? { width: 1080, height: 1920 } : { width: 1200, height: 630 };

  const line = await getShippedLineById(id).catch(() => null);
  if (!line) {
    return NextResponse.json({ error: "Line not found" }, { status: 404 });
  }
  const profile = await getProfileByUserId(line.userId).catch(() => null);
  const name = profile?.display_name || profile?.handle || "II.I builder";
  const body = (line.body ?? "").slice(0, story ? 280 : 180);

  return new ImageResponse(shareCardJsx({ name, body, story }), size);
}
