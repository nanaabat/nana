import { ImageResponse } from "next/og";
import { headers } from "next/headers";
import { isEsixvvHost, PHYSICAL_OS } from "@/lib/copy/physical-os";

export const alt = "Doud is your making buddy.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const host = ((await headers()).get("host") ?? "").split(":")[0];
  const esi = isEsixvvHost(host);
  const kicker = esi ? PHYSICAL_OS.name : "Doud";
  const line = esi ? PHYSICAL_OS.line : "Doud is your making buddy.";
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          background: "#f6f4f1",
          color: "#2A2A2E",
          padding: "80px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 28, letterSpacing: 4, textTransform: "uppercase" }}>{kicker}</div>
        <div style={{ fontSize: esi ? 64 : 76, marginTop: 24, lineHeight: 1.05, maxWidth: 900 }}>
          {line}
        </div>
      </div>
    ),
    size,
  );
}
