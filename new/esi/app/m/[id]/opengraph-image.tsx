import { ImageResponse } from "next/og";
import { loadPublicMomentOgPreview } from "@/lib/social/ii1-post-og";
import { parseShareLandingParams } from "@/lib/social/share-modes";

export const alt = "II.I post";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const runtime = "nodejs";
export const revalidate = 3600;

type Props = {
  params: Promise<{ id: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function Image({ params, searchParams }: Props) {
  const { id } = await params;
  const spRaw = (await Promise.resolve(searchParams ?? {})) as Record<
    string,
    string | string[] | undefined
  >;
  const one = (v: string | string[] | undefined) =>
    Array.isArray(v) ? v[0] : v;
  const landing = parseShareLandingParams({
    view: one(spRaw.view),
    i: one(spRaw.i),
    stamp: one(spRaw.stamp),
    state: one(spRaw.state),
  });
  const preview = await loadPublicMomentOgPreview(id, {
    view: landing.view,
    stillIndex: landing.stillIndex,
    stampId: landing.stampId,
  }).catch(() => null);
  const handle = preview?.handle ? `@${preview.handle}` : "II.I";
  const photo = preview?.imageFetchUrl;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: "#121212",
          color: "#f5f5f7",
          fontFamily: "sans-serif",
        }}
      >
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo}
            alt=""
            width={1200}
            height={630}
            style={{
              position: "absolute",
              inset: 0,
              width: 1200,
              height: 630,
              objectFit: "cover",
            }}
          />
        ) : null}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            background:
              "linear-gradient(180deg, rgba(18,18,18,0.08) 40%, rgba(18,18,18,0.82) 100%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 48,
            right: 48,
            bottom: 40,
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <div style={{ fontSize: 28, letterSpacing: 2, opacity: 0.88 }}>II.I</div>
          <div style={{ fontSize: 52, fontWeight: 700, letterSpacing: -1 }}>{handle}</div>
        </div>
      </div>
    ),
    { ...size },
  );
}
