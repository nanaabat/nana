import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";
import { getShippedLineById } from "@/lib/db/ii1-lines";
import { getProfileByUserId } from "@/lib/db/profiles";
import { linePublicOrigin } from "@/lib/ii1/line-domain";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import { resolveOgImageFetchUrl } from "@/lib/social/ii1-post-og";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

type ShareCardInput = {
  name: string;
  handle: string | null;
  avatarUrl: string | null;
  body: string;
  story: boolean;
  footerLabel: string;
};

export function lineShareFooterLabel(origin?: string): string {
  try {
    const host = new URL(origin ?? linePublicOrigin()).hostname.replace(/^www\./, "");
    return `${host} · Line Lane`;
  } catch {
    return "tryesi.com · Line Lane";
  }
}

function shareCardJsx(input: ShareCardInput) {
  const isStory = input.story;
  const displayHandle = input.handle ? `@${input.handle.replace(/^@/, "")}` : null;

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
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          {input.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={input.avatarUrl}
              alt=""
              width={isStory ? 96 : 72}
              height={isStory ? 96 : 72}
              style={{ borderRadius: 999, objectFit: "cover" }}
            />
          ) : (
            <div
              style={{
                width: isStory ? 96 : 72,
                height: isStory ? 96 : 72,
                borderRadius: 999,
                background: "#2a2a34",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: isStory ? 40 : 30,
                fontWeight: 700,
              }}
            >
              {input.name.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {displayHandle ? (
              <div style={{ fontSize: isStory ? 40 : 30, fontWeight: 700 }}>{displayHandle}</div>
            ) : null}
            <div style={{ fontSize: isStory ? 30 : 24, opacity: 0.85 }}>{input.name}</div>
          </div>
        </div>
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
      <div style={{ fontSize: isStory ? 28 : 22, opacity: 0.7 }}>{input.footerLabel}</div>
    </div>
  );
}

async function renderShareCard(input: ShareCardInput, size: { width: number; height: number }) {
  try {
    return new ImageResponse(shareCardJsx(input), size);
  } catch {
    if (!input.avatarUrl) throw new Error("share card render failed");
    return new ImageResponse(shareCardJsx({ ...input, avatarUrl: null }), size);
  }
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
  const handle = profile?.handle ?? null;
  const rawAvatar = sanitizeAvatarUrl(profile?.avatar_url ?? null);
  const avatarUrl = rawAvatar ? await resolveOgImageFetchUrl(rawAvatar).catch(() => null) : null;
  const body = (line.body ?? "").slice(0, story ? 280 : 180);

  try {
    return await renderShareCard(
      {
        name,
        handle,
        avatarUrl,
        body,
        story,
        footerLabel: lineShareFooterLabel(),
      },
      size,
    );
  } catch (err) {
    console.error("[ii1/lines/share-image]", err);
    return NextResponse.json({ error: "Could not render share card" }, { status: 500 });
  }
}
