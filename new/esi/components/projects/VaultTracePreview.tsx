"use client";

import { traceMediaUrl, traceOverlayLayers } from "@/lib/projects/vault-trace";
import { VaultFaceMedia } from "./VaultFaceMedia";

export function VaultTracePreview({ overlay }: { overlay?: Record<string, unknown> }) {
  const layers = traceOverlayLayers(overlay);
  const stillUrl = traceMediaUrl(overlay?.still_url);
  if (!layers.length) return null;

  return (
    <div
      className="esi-vault-trace-sheet__overlay"
      role="img"
      aria-label={stillUrl ? "Trace over original post" : "Trace drawing"}
    >
      {stillUrl ? (
        <div className="esi-vault-trace-sheet__original" aria-hidden>
          <VaultFaceMedia
            src={stillUrl}
            className="esi-vault-trace-sheet__still"
          />
        </div>
      ) : null}
      {/* The PNG retains the drawing canvas ratio, including on older Traces.
          Size the original to that frame using the composer's centered cover crop. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {layers.map((url, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={url} src={url} alt="" className="esi-vault-trace-sheet__ink"
          style={i === 0 ? undefined : { position: "absolute", inset: 0, width: "100%", height: "100%" }} />
      ))}
    </div>
  );
}

