"use client";

import { useCallback, useEffect, useState } from "react";
import { Ii1ProfileMessages } from "@/components/feed/Ii1ProfileMessages";
import { Ii1PublicLinesFeed } from "@/components/feed/Ii1PublicLinesFeed";
import { Ii1LineWorldsFeed } from "@/components/feed/Ii1LineWorldsFeed";
import { Ii1LineFloatingDock } from "@/components/feed/Ii1LineFloatingDock";
import { Ii1ShipLineComposer } from "@/components/feed/Ii1ShipLineComposer";
import {
  type Ii1LineSurfaceId,
  II1_LINE_CHAINS_LABEL,
  II1_LINE_LADDER_LABEL,
  II1_LINE_WORLDS_LABEL,
  II1_LINE_YOURS_LABEL,
  parseIi1LineSurface,
} from "@/lib/ii1/shipped-lines";
import { readShipLineSeedFromSearch } from "@/lib/ii1/line-work-ref";

type Props = {
  profileHandle: string;
  viewerAvatarUrl?: string | null;
};

function readSurfaceFromUrl(): Ii1LineSurfaceId {
  if (typeof window === "undefined") return "lines";
  const params = new URLSearchParams(window.location.search);
  const { openShip } = readShipLineSeedFromSearch(params);
  if (openShip || params.get("drop") === "1" || params.get("drop") === "true") {
    return "yours";
  }
  if (params.get("vault")) return "inbox";
  if (params.get("surface") === "inbox" || params.get("tab") === "inbox") return "inbox";
  if (params.get("surface") || params.get("tab")) {
    return parseIi1LineSurface(params.get("surface") || params.get("tab"));
  }
  return "lines";
}

function readFocusLineId(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  return (params.get("line") ?? "").trim() || null;
}

function readOpenChain(): boolean {
  if (typeof window === "undefined") return false;
  const params = new URLSearchParams(window.location.search);
  return params.get("chain") === "1" || params.get("chain") === "true";
}

function readPeerHandle(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const peer = (params.get("peer") ?? "").trim().replace(/^@+/, "");
  return peer || null;
}

function readVaultProjectId(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  return (params.get("vault") ?? "").trim() || null;
}

function writeSurfaceToUrl(surface: Ii1LineSurfaceId, lineId?: string | null) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (surface === "lines") {
    url.searchParams.delete("surface");
    url.searchParams.delete("tab");
  } else {
    url.searchParams.set("surface", surface);
    url.searchParams.delete("tab");
  }
  if (lineId) url.searchParams.set("line", lineId);
  else url.searchParams.delete("line");
  window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
}

/**
 * Keep-alive Line dock panels: Ladder / Yours / Worlds / Chains.
 */
export function Ii1LineSurface({ profileHandle, viewerAvatarUrl = null }: Props) {
  const [surface, setSurface] = useState<Ii1LineSurfaceId>("lines");
  const [focusLineId, setFocusLineId] = useState<string | null>(null);
  const [openChain, setOpenChain] = useState(false);
  const [peerHandle, setPeerHandle] = useState<string | null>(null);
  const [vaultProjectId, setVaultProjectId] = useState<string | null>(null);
  const [dropOpen, setDropOpen] = useState(false);
  const [seedBody, setSeedBody] = useState("");
  const [yoursVisited, setYoursVisited] = useState(false);
  const [worldsVisited, setWorldsVisited] = useState(false);
  const [inboxVisited, setInboxVisited] = useState(false);

  useEffect(() => {
    const next = readSurfaceFromUrl();
    setSurface(next);
    if (next === "yours") setYoursVisited(true);
    if (next === "worlds") setWorldsVisited(true);
    if (next === "inbox") setInboxVisited(true);
    setFocusLineId(readFocusLineId());
    setOpenChain(readOpenChain());
    setPeerHandle(readPeerHandle());
    setVaultProjectId(readVaultProjectId());
    if (typeof window === "undefined") return;
    const { seed } = readShipLineSeedFromSearch(window.location.search);
    if (seed) setSeedBody(seed);

    // Instagram dock: warm Yours / Worlds / Chains in the background so taps are 0s.
    const warmId = window.setTimeout(() => {
      setYoursVisited(true);
      setWorldsVisited(true);
      setInboxVisited(true);
    }, 400);

    const onPop = () => {
      const popped = readSurfaceFromUrl();
      setSurface(popped);
      if (popped === "yours") setYoursVisited(true);
      if (popped === "worlds") setWorldsVisited(true);
      if (popped === "inbox") setInboxVisited(true);
      setFocusLineId(readFocusLineId());
      setOpenChain(readOpenChain());
      setPeerHandle(readPeerHandle());
      setVaultProjectId(readVaultProjectId());
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.clearTimeout(warmId);
      window.removeEventListener("popstate", onPop);
    };
  }, []);

  const selectSurface = useCallback((next: Ii1LineSurfaceId) => {
    setSurface(next);
    if (next === "yours") setYoursVisited(true);
    if (next === "worlds") setWorldsVisited(true);
    if (next === "inbox") setInboxVisited(true);
    const lineKeep = next === "lines" ? focusLineId : null;
    writeSurfaceToUrl(next, lineKeep);
    if (next === "lines" && focusLineId) {
      requestAnimationFrame(() => {
        document.getElementById(`ii1-line-${focusLineId}`)?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      });
    }
  }, [focusLineId]);

  const headerTitle =
    surface === "inbox"
      ? II1_LINE_CHAINS_LABEL
      : surface === "yours"
        ? II1_LINE_YOURS_LABEL
        : surface === "worlds"
          ? II1_LINE_WORLDS_LABEL
          : II1_LINE_LADDER_LABEL;

  const showLane = surface === "lines";
  const showYours = surface === "yours";
  const showWorlds = surface === "worlds";
  const showInbox = surface === "inbox";

  return (
    <section className="ii1-line-surface ii1-line-surface--lane ii1-msgs--sheet" aria-label="Line">
      <header className="ii1-line-surface__head">
        <h1 className="ii1-line-surface__title">{headerTitle}</h1>
      </header>

      <div className="ii1-line-surface__body">
        <div
          className={`ii1-line-surface__panel${showLane ? "" : " is-hidden"}`}
          aria-hidden={!showLane}
        >
          <Ii1PublicLinesFeed
            viewerHandle={profileHandle}
            scope="feed"
            showComposer={false}
            focusLineId={focusLineId}
            openChain={openChain}
            active={showLane}
          />
        </div>

        {yoursVisited ? (
          <div
            className={`ii1-line-surface__panel ii1-line-surface__panel--yours${showYours ? "" : " is-hidden"}`}
            aria-hidden={!showYours}
          >
            <Ii1PublicLinesFeed
              viewerHandle={profileHandle}
              scope="mine"
              showComposer
              profileMode
              active={showYours}
            />
          </div>
        ) : null}

        {worldsVisited ? (
          <div
            className={`ii1-line-surface__panel ii1-line-surface__panel--worlds${showWorlds ? "" : " is-hidden"}`}
            aria-hidden={!showWorlds}
          >
            <Ii1LineWorldsFeed viewerHandle={profileHandle} active={showWorlds} />
          </div>
        ) : null}

        {inboxVisited ? (
          <div
            className={`ii1-line-surface__panel ii1-line-surface__panel--inbox${showInbox ? "" : " is-hidden"}`}
            aria-hidden={!showInbox}
          >
            <Ii1ProfileMessages
              layout="sheet"
              profileHandle={profileHandle}
              peerHandle={peerHandle ?? undefined}
              vaultProjectId={vaultProjectId ?? undefined}
              isOwner
              viewerSignedIn
              embedded
            />
          </div>
        ) : null}
      </div>

      <Ii1LineFloatingDock
        surface={surface}
        onSurface={selectSurface}
        onDrop={() => setDropOpen(true)}
        viewerAvatarUrl={viewerAvatarUrl}
      />

      <Ii1ShipLineComposer
        variant="sheet"
        open={dropOpen}
        seedBody={seedBody}
        viewerHandle={profileHandle}
        onClose={() => setDropOpen(false)}
        onShipped={() => {
          setDropOpen(false);
          setSeedBody("");
          selectSurface("lines");
        }}
      />
    </section>
  );
}
