import { ImageResponse } from "next/og";
import { parseChronicleShareStateId } from "@/lib/chronicle/chronicle-share-landing";
import { loadVaultChronicleOgPreview } from "@/lib/chronicle/vault-chronicle-og";

export const alt = "Vault on II.I";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const runtime = "nodejs";
export const revalidate = 3600;

type Props = {
  params: Promise<{ handle: string; slug: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function Image({ params, searchParams }: Props) {
  const { handle, slug } = await params;
  const spRaw = (await Promise.resolve(searchParams ?? {})) as Record<
    string,
    string | string[] | undefined
  >;
  const stateRaw = Array.isArray(spRaw.state) ? spRaw.state[0] : spRaw.state;
  const preview = await loadVaultChronicleOgPreview({
    handle,
    slug,
    stateId: parseChronicleShareStateId(stateRaw),
  }).catch(() => null);
  const who = preview?.handle ? `@${preview.handle}` : "II.I";
  const title = preview?.title || "Vault";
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
            background: "rgba(18,18,18,0.42)",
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
          <div style={{ fontSize: 22, letterSpacing: 2, opacity: 0.88 }}>CHRONICLE</div>
          <div style={{ fontSize: 48, fontWeight: 700, letterSpacing: -1 }}>{title}</div>
          <div style={{ fontSize: 28, opacity: 0.9 }}>{who}</div>
        </div>
      </div>
    ),
    { ...size },
  );
}
