"use client";

import { useEffect, useMemo, useState } from "react";
import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";
import { saveIi1MediaFilesToDevice } from "@/lib/media/ii1-share-export";
import { parseLineWorkRef } from "@/lib/ii1/line-work-ref";
import { trackShareEvent } from "@/lib/social/share-analytics";
import {
  adaptChainCard,
  adaptFilesOnly,
  adaptTextLink,
  buildLineSharePackage,
} from "@/lib/social/share-package";
import { shareFilesOnly } from "@/lib/social/web-share";
import { lockBodyScroll } from "@/lib/ui/body-scroll-lock";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";

type Props = {
  open: boolean;
  onClose: () => void;
  line: Ii1ShippedLine;
  rootLineId?: string | null;
  viewerSignedIn?: boolean;
};

type Peer = {
  handle: string;
  displayName: string;
  avatarUrl?: string | null;
  threadId?: string;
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

export function Ii1LineShareSheet({
  open,
  onClose,
  line,
  rootLineId,
  viewerSignedIn = false,
}: Props) {
  const [status, setStatus] = useState<string | null>(null);
  const [peers, setPeers] = useState<Peer[]>([]);
  const [sending, setSending] = useState<string | null>(null);
  const name = line.authorDisplayName || line.authorHandle || "Someone";
  const handle = line.authorHandle?.replace(/^@/, "") ?? null;
  const avatarSrc = sanitizeAvatarUrl(line.authorAvatarUrl);
  const work = useMemo(() => parseLineWorkRef(line.body), [line.body]);
  const pkg = useMemo(
    () =>
      buildLineSharePackage({
        lineId: line.id,
        body: line.body,
        displayName: name,
        handle,
        avatarUrl: line.authorAvatarUrl,
        parentId: line.quoteToLineId || line.forkFromLineId || null,
        rootLineId: rootLineId ?? line.rootLineId ?? line.id,
        workPostId: work?.kind === "moment_post" ? work.id : null,
      }),
    [line, name, handle, rootLineId, work],
  );

  useEffect(() => {
    if (!open) return;
    trackShareEvent("share.opened", {
      kind: "line",
      id: line.id,
      has_stamp: false,
      has_state: false,
    });
    return lockBodyScroll();
  }, [open, line.id]);

  useEffect(() => {
    if (!open || !viewerSignedIn) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/messages", { credentials: "include" });
        const data = (await res.json().catch(() => ({}))) as {
          threads?: Array<{
            id: string;
            peerHandle: string;
            peerDisplayName?: string;
            peerAvatarUrl?: string;
          }>;
        };
        if (cancelled) return;
        setPeers(
          (data.threads ?? []).slice(0, 8).map((t) => ({
            handle: t.peerHandle,
            displayName: t.peerDisplayName || t.peerHandle,
            avatarUrl: t.peerAvatarUrl,
            threadId: t.id,
          })),
        );
      } catch {
        if (!cancelled) setPeers([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, viewerSignedIn]);

  if (!open) return null;

  async function copyLink() {
    const text = adaptTextLink(pkg).text;
    trackShareEvent("share.adapter", { kind: "line", adapter: "textLink", id: pkg.id });
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Line link copied");
    } catch {
      setStatus("Could not copy");
    }
  }

  async function sendTo(peer: Peer) {
    if (!viewerSignedIn || sending) return;
    setSending(peer.handle);
    setStatus(null);
    try {
      let threadId = peer.threadId;
      if (!threadId) {
        const start = await fetch("/api/messages", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ handle: peer.handle }),
        });
        const startData = (await start.json().catch(() => ({}))) as {
          threadId?: string;
          message?: string;
        };
        if (!start.ok || !startData.threadId) {
          throw new Error(startData.message || "Could not open conversation");
        }
        threadId = startData.threadId;
      }
      const card = adaptChainCard(pkg);
      trackShareEvent("share.adapter", {
        kind: "line",
        adapter: "chainCard",
        id: pkg.id,
      });
      const send = await fetch(`/api/messages/${encodeURIComponent(threadId)}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: card.body }),
      });
      const sendData = (await send.json().catch(() => ({}))) as { message?: string };
      if (!send.ok) throw new Error(sendData.message || "Could not send");
      setStatus(`Sent to @${peer.handle}`);
      window.setTimeout(() => onClose(), 700);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Could not send");
    } finally {
      setSending(null);
    }
  }

  async function shareStoryImage() {
    setStatus(null);
    const files = adaptFilesOnly(pkg);
    trackShareEvent("share.adapter", { kind: "line", adapter: "filesOnly", id: pkg.id });
    const url = pkg.cardImageUrl || files.mediaUrl;
    if (!url) {
      setStatus("Could not load story card");
      return;
    }
    const file = await fetchShareFile(url.replace("wide", "story").includes("format=story")
      ? url
      : `${url}${url.includes("?") ? "&" : "?"}format=story`.replace("format=story&format=story", "format=story"), "line-story.png");
    /* Prefer dedicated story image URL from package card path. */
    const storyUrl = (pkg.cardImageUrl || "").replace("format=wide", "format=story");
    const storyFile =
      (await fetchShareFile(
        storyUrl.includes("format=")
          ? storyUrl.replace(/format=\w+/, "format=story")
          : `${(pkg.cardImageUrl || url).split("?")[0]}?format=story`,
        "line-story.png",
      )) || file;
    if (!storyFile) {
      setStatus("Could not load story card");
      return;
    }
    await navigator.clipboard.writeText(adaptTextLink(pkg).text).catch(() => undefined);
    const outcome = await saveIi1MediaFilesToDevice([storyFile], { preferPhotos: true });
    if (outcome === "shared") setStatus("Opened share sheet");
    else if (outcome === "opened") setStatus("Image opened. Long-press to save.");
    else if (outcome === "downloaded") setStatus("Image downloaded");
    else if (outcome === "cancelled") setStatus(null);
    else setStatus("Could not share story card");
  }

  async function shareWideImage() {
    setStatus(null);
    const text = adaptTextLink(pkg).text;
    trackShareEvent("share.adapter", { kind: "line", adapter: "filesOnly", id: pkg.id });
    await navigator.clipboard.writeText(text).catch(() => undefined);
    const url = pkg.cardImageUrl || pkg.mediaUrl;
    if (!url) {
      setStatus("Could not load image. Line link is on your clipboard.");
      return;
    }
    const file = await fetchShareFile(url, "line-card.png");
    if (!file) {
      setStatus("Could not load image. Line link is on your clipboard.");
      return;
    }

    const outcome = await shareFilesOnly([file]);

    if (outcome === "shared") {
      setStatus("Share opened. Line link is on your clipboard.");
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
        {viewerSignedIn && peers.length > 0 ? (
          <ul className="ii1-line-share__actions">
            {peers.map((peer) => (
              <li key={peer.handle}>
                <button
                  type="button"
                  disabled={Boolean(sending)}
                  onClick={() => void sendTo(peer)}
                >
                  {sending === peer.handle ? "Sending…" : `Send to @${peer.handle}`}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <ul className="ii1-line-share__actions">
          <li>
            <a href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(adaptTextLink(pkg).text)}`} target="_blank" rel="noopener noreferrer">
              Post on X
            </a>
          </li>
          <li>
            <a href={`https://www.threads.net/intent/post?text=${encodeURIComponent(adaptTextLink(pkg).text)}`} target="_blank" rel="noopener noreferrer">
              Post on Threads
            </a>
          </li>
          <li>
            <a
              href={`https://www.reddit.com/submit?url=${encodeURIComponent(pkg.permalink)}&title=${encodeURIComponent(pkg.title || "Line on II.I")}`}
              target="_blank"
              rel="noopener noreferrer"
            >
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
