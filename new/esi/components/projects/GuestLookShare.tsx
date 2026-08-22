"use client";

import { useState } from "react";
import { GUEST_LOOK_COPY, guestLookHref } from "@/lib/projects/guest-look";

type Props = {
  projectId: string;
  visibility: string;
  origin: string;
  canShare: boolean;
};

export function GuestLookShare({ projectId, visibility, origin, canShare }: Props) {
  const [copied, setCopied] = useState(false);
  const href = guestLookHref(projectId, origin);
  const publicOk = visibility === "public" || visibility === "unlisted";

  async function copy() {
    try {
      await navigator.clipboard.writeText(href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="esi-guest-look">
      <p className="esi-vault-desk__kicker">Guest look</p>
      <p className="esi-vault-desk__hint">{GUEST_LOOK_COPY}</p>
      {!publicOk ? (
        <p className="esi-vault-desk__hint">
          Vault is private. Set public or unlisted in Settings, or invite Viewer. People stays members-only.
        </p>
      ) : null}
      <div className="esi-vault-desk__empty-actions">
        <button type="button" className="esi-vault-desk__btn" onClick={() => void copy()} disabled={!canShare && !publicOk}>
          {copied ? "Copied" : "Copy guest Chronicle link"}
        </button>
        <a className="esi-vault-desk__btn" href={href}>
          Open Chronicle
        </a>
      </div>
    </div>
  );
}
