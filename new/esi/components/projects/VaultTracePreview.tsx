"use client";

import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import { VaultFaceMedia } from "./VaultFaceMedia";

export function VaultTracePreview({ overlay }: { overlay?: Record<string, unknown> }) {
  const inkUrl = typeof overlay?.overlay_url === "string"
    ? sanitizeAvatarUrl(overlay.overlay_url)
    : null;
  const stillUrl = typeof overlay?.still_url === "string"
    ? sanitizeAvatarUrl(overlay.still_url)
    : null;

  if (!inkUrl) return null;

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
      <img src={inkUrl} alt="" className="esi-vault-trace-sheet__ink" />
    </div>
  );
}
