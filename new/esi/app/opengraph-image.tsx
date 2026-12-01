import { ImageResponse } from "next/og";

export const alt = "Doud is your making buddy.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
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
        <div style={{ fontSize: 28, letterSpacing: 4, textTransform: "uppercase" }}>Doud</div>
        <div style={{ fontSize: 76, marginTop: 24, lineHeight: 1.05, maxWidth: 900 }}>
          Doud is your making buddy.
        </div>
      </div>
    ),
    size,
  );
}
