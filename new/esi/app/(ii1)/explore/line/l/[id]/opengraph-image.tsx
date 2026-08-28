import { ImageResponse } from "next/og";
import { getShippedLineById } from "@/lib/db/ii1-lines";
import { getProfileByUserId } from "@/lib/db/profiles";

export const alt = "Line on II.I";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const runtime = "nodejs";
export const revalidate = 3600;

type Props = { params: Promise<{ id: string }> };

export default async function Image({ params }: Props) {
  const { id } = await params;
  const line = await getShippedLineById(id).catch(() => null);
  const profile = line ? await getProfileByUserId(line.userId).catch(() => null) : null;
  const name = profile?.display_name || profile?.handle || "II.I builder";
  const body = (line?.body ?? "Line on II.I").slice(0, 180);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 48,
          background: "#121212",
          color: "#f5f5f7",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              fontSize: 22,
              fontWeight: 800,
              letterSpacing: 3,
              padding: "8px 14px",
              border: "2px solid #f5f5f7",
              borderRadius: 8,
            }}
          >
            LINE
          </div>
          <div style={{ fontSize: 24, opacity: 0.75 }}>on II.I</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 36, fontWeight: 700 }}>{name}</div>
          <div style={{ fontSize: 40, lineHeight: 1.35, fontWeight: 500 }}>{body}</div>
        </div>
        <div style={{ fontSize: 22, opacity: 0.65 }}>tryesi.com · Process in motion</div>
      </div>
    ),
    { ...size },
  );
}
