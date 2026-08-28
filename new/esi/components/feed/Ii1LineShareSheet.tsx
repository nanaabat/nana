"use client";

import { useEffect, useMemo, useState } from "react";
import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";
import { buildLineShareLinks } from "@/lib/ii1/line-share";
import { shareFilesOnly, shareLinkOnly } from "@/lib/social/web-share";
import { lockBodyScroll } from "@/lib/ui/body-scroll-lock";

type Props = {
  open: boolean;
  onClose: () => void;
  line: Ii1ShippedLine;
};

async function fetchShareBlob(url: string): Promise<File | null> {
  try {
    const res = await fetch(url, { credentials: "include" });
    if (!res.ok) return null;
    const blob = await res.blob();
    const type = blob.type || "image/png";
    return new File([blob], "line-on-ii1.png", { type });
  } catch {
    return null;
  }
}

export function Ii1LineShareSheet({ open, onClose, line }: Props) {
  const [status, setStatus] = useState<string | null>(null);
  const name = line.authorDisplayName || line.authorHandle || "Someone";
  const links = useMemo(
    () =>
      buildLineShareLinks({
        lineId: line.id,
        text: line.body,
        authorName: name,
      }),
    [line.id, line.body, name],
  );

  useEffect(() => {
    if (!open) return;
    return lockBodyScroll();
  }, [open]);

  if (!open) return null;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(links.url);
      setStatus("Link copied");
    } catch {
      setStatus("Could not copy");
    }
  }

  async function shareStoryImage() {
    setStatus(null);
    const file = await fetchShareBlob(links.storyImage);
    if (!file) {
      setStatus("Could not load story card");
      return;
    }
    const out = await shareFilesOnly([file]);
    if (out === "shared") setStatus("Opened share sheet");
    else if (out === "cancelled") setStatus(null);
    else window.open(links.storyImage, "_blank", "noopener,noreferrer");
  }

  async function shareWideImage() {
    setStatus(null);
    const file = await fetchShareBlob(links.wideImage);
    if (file) {
      const out = await shareFilesOnly([file]);
      if (out === "shared") return;
    }
    void shareLinkOnly({ title: "Line on II.I", text: line.body.slice(0, 120), url: links.url });
  }

  return (
    <div className="ii1-line-share" role="dialog" aria-modal="true" aria-label="Share Line">
      <button type="button" className="ii1-line-share__backdrop" aria-label="Close" onClick={onClose} />
      <div className="ii1-line-share__panel">
        <header className="ii1-line-share__head">
          <h2>Share Line</h2>
          <button type="button" onClick={onClose}>
            Close
          </button>
        </header>
        <p className="ii1-line-share__hint">
          Identity card shows LINE on II.I for X, Threads, Reddit, and Stories.
        </p>
        <div className="ii1-line-share__preview" aria-hidden>
          <span className="ii1-line-share__brand">LINE · II.I</span>
          <strong>{name}</strong>
          <p>{line.body.slice(0, 160)}</p>
        </div>
        <ul className="ii1-line-share__actions">
          <li>
            <a href={links.x} target="_blank" rel="noopener noreferrer">
              Post on X
            </a>
          </li>
          <li>
            <a href={links.threads} target="_blank" rel="noopener noreferrer">
              Post on Threads
            </a>
          </li>
          <li>
            <a href={links.reddit} target="_blank" rel="noopener noreferrer">
              Post on Reddit
            </a>
          </li>
          <li>
            <button type="button" onClick={() => void shareStoryImage()}>
              Instagram Stories card
            </button>
          </li>
          <li>
            <button type="button" onClick={() => void shareWideImage()}>
              Share image + link
            </button>
          </li>
          <li>
            <button type="button" onClick={() => void copyLink()}>
              Copy Line link
            </button>
          </li>
        </ul>
        {status ? (
          <p className="ii1-line-share__status" role="status">
            {status}
          </p>
        ) : null}
      </div>
    </div>
  );
}
