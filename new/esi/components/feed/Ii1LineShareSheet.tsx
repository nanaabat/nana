"use client";

import { useEffect, useMemo, useState } from "react";
import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";
import { buildLineShareLinks } from "@/lib/ii1/line-share";
import { saveIi1MediaFilesToDevice } from "@/lib/media/ii1-share-export";
import { shareFileOrLink } from "@/lib/social/web-share";
import { lockBodyScroll } from "@/lib/ui/body-scroll-lock";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";

type Props = {
  open: boolean;
  onClose: () => void;
  line: Ii1ShippedLine;
  rootLineId?: string | null;
};

async function fetchShareFile(url: string, fileName: string): Promise<File | null> {
  try {
    const res = await fetch(url, { credentials: "include" });
    if (!res.ok) return null;
    const blob = await res.blob();
    const type = (blob.type || "image/png").toLowerCase();
    if (!type.startsWith("image/")) return null;
    return new File([blob], fileName, { type });
  } catch {
    return null;
  }
}

export function Ii1LineShareSheet({ open, onClose, line, rootLineId }: Props) {
  const [status, setStatus] = useState<string | null>(null);
  const name = line.authorDisplayName || line.authorHandle || "Someone";
  const handle = line.authorHandle?.replace(/^@/, "") ?? null;
  const avatarSrc = sanitizeAvatarUrl(line.authorAvatarUrl);
  const links = useMemo(
    () =>
      buildLineShareLinks({
        lineId: line.id,
        text: line.body,
        authorName: name,
        authorHandle: handle ?? undefined,
        rootLineId: rootLineId ?? line.rootLineId ?? line.id,
      }),
    [line.id, line.body, line.rootLineId, name, handle, rootLineId],
  );

  useEffect(() => {
    if (!open) return;
    return lockBodyScroll();
  }, [open]);

  if (!open) return null;

  async function copyLink(url: string, label: string) {
    try {
      await navigator.clipboard.writeText(url);
      setStatus(`${label} copied`);
    } catch {
      setStatus("Could not copy");
    }
  }

  async function shareStoryImage() {
    setStatus(null);
    const file = await fetchShareFile(links.storyImage, "line-story.png");
    if (!file) {
      setStatus("Could not load story card");
      return;
    }
    const outcome = await saveIi1MediaFilesToDevice([file], { preferPhotos: true });
    if (outcome === "shared") setStatus("Opened share sheet");
    else if (outcome === "opened") setStatus("Image opened. Long-press to save.");
    else if (outcome === "downloaded") setStatus("Image downloaded");
    else if (outcome === "cancelled") setStatus(null);
    else setStatus("Could not share story card");
  }

  async function shareWideImage() {
    setStatus(null);
    const text = `${line.body.slice(0, 120)}\n\n${links.url}`;
    await navigator.clipboard.writeText(text).catch(() => undefined);
    const file = await fetchShareFile(links.wideImage, "line-card.png");
    if (!file) {
      setStatus("Could not load image. Line link is on your clipboard.");
      return;
    }

    const outcome = await shareFileOrLink({
      file,
      title: "Line on II.I",
      text,
      url: links.url,
    });

    if (outcome === "shared_file") {
      setStatus("Share opened. Line link is on your clipboard.");
      return;
    }
    if (outcome === "shared_link") {
      setStatus("Share opened");
      return;
    }
    if (outcome === "copied") {
      setStatus("Line link copied");
      return;
    }
    if (outcome === "cancelled") {
      setStatus(null);
      return;
    }

    const saveOutcome = await saveIi1MediaFilesToDevice([file], { preferPhotos: true });
    if (saveOutcome === "shared" || saveOutcome === "opened" || saveOutcome === "downloaded") {
      setStatus("Image shared. Line link is on your clipboard.");
      return;
    }
    setStatus("Could not share. Line link is on your clipboard.");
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
          Identity card for Stories, X, Threads, and Reddit. Permalink opens on tryesi.com.
        </p>
        <div className="ii1-line-share__preview" aria-hidden>
          <span className="ii1-line-share__brand">LINE · II.I</span>
          <div className="ii1-line-share__author">
            <span className="ii1-line-share__avatar">
              {avatarSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarSrc} alt="" />
              ) : (
                <span>{name.slice(0, 1).toUpperCase()}</span>
              )}
            </span>
            <span className="ii1-line-share__identity">
              {handle ? <strong>@{handle}</strong> : <strong>{name}</strong>}
              {handle && name !== handle ? <span>{name}</span> : null}
            </span>
          </div>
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
            <button type="button" onClick={() => void copyLink(links.url, "Line link")}>
              Copy Line link
            </button>
          </li>
          <li>
            <button type="button" onClick={() => void copyLink(links.chainUrl, "Chain link")}>
              Copy whole chain link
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
