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
import { parseLineProfileHandle } from "@/lib/ii1/line-profile";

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
  if (params.get("handle")) return "yours";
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

function readLineProfileHandle(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  return parseLineProfileHandle(params.get("handle"));
}

function readVaultProjectId(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  return (params.get("vault") ?? "").trim() || null;
}

function writeSurfaceToUrl(
  surface: Ii1LineSurfaceId,
  lineId?: string | null,
  lineProfileHandle?: string | null,
) {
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
  if (surface === "yours" && lineProfileHandle) {
    url.searchParams.set("handle", lineProfileHandle);
  } else {
    url.searchParams.delete("handle");
  }
  if (surface !== "inbox") {
    url.searchParams.delete("peer");
    url.searchParams.delete("vault");
    url.searchParams.delete("chain");
  }
  window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
}

/**
 * Line dock rooms: Ladder / Yours / Worlds / Chains.
 * Only one room is mounted at a time (Instagram tab model) so Chains cannot bleed.
 */
export function Ii1LineSurface({ profileHandle, viewerAvatarUrl = null }: Props) {
  const [surface, setSurface] = useState<Ii1LineSurfaceId>("lines");
  const [focusLineId, setFocusLineId] = useState<string | null>(null);
  const [openChain, setOpenChain] = useState(false);
  const [peerHandle, setPeerHandle] = useState<string | null>(null);
  const [lineProfileHandle, setLineProfileHandle] = useState<string | null>(null);
  const [vaultProjectId, setVaultProjectId] = useState<string | null>(null);
  const [dropOpen, setDropOpen] = useState(false);
  const [seedBody, setSeedBody] = useState("");

  useEffect(() => {
    const next = readSurfaceFromUrl();
    setSurface(next);
    setFocusLineId(readFocusLineId());
    setOpenChain(readOpenChain());
    setPeerHandle(readPeerHandle());
    setLineProfileHandle(readLineProfileHandle());
    setVaultProjectId(readVaultProjectId());
    if (typeof window === "undefined") return;
    const { seed } = readShipLineSeedFromSearch(window.location.search);
    if (seed) setSeedBody(seed);

    const onPop = () => {
      const popped = readSurfaceFromUrl();
      setSurface(popped);
      setFocusLineId(readFocusLineId());
      setOpenChain(readOpenChain());
      setPeerHandle(readPeerHandle());
      setLineProfileHandle(readLineProfileHandle());
      setVaultProjectId(readVaultProjectId());
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const selectSurface = useCallback(
    (next: Ii1LineSurfaceId) => {
      setSurface(next);
      if (next !== "inbox") {
        setPeerHandle(null);
        setVaultProjectId(null);
        setOpenChain(false);
      }
      // Dock rooms always open own Yours (peer Line profiles use ?handle= via full nav).
      setLineProfileHandle(null);
      const lineKeep = next === "lines" ? focusLineId : null;
      writeSurfaceToUrl(next, lineKeep, null);
      if (next === "lines" && focusLineId) {
        requestAnimationFrame(() => {
          document.getElementById(`ii1-line-${focusLineId}`)?.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
        });
      }
    },
    [focusLineId],
  );

  const viewerNorm = profileHandle.replace(/^@/, "").trim().toLowerCase();
  const peerNorm = (lineProfileHandle || "").replace(/^@/, "").trim().toLowerCase();
  const viewingPeer = Boolean(peerNorm && peerNorm !== viewerNorm);

  const headerTitle =
    surface === "inbox"
      ? II1_LINE_CHAINS_LABEL
      : surface === "yours"
        ? viewingPeer
          ? `@${lineProfileHandle}`
          : II1_LINE_YOURS_LABEL
        : surface === "worlds"
          ? II1_LINE_WORLDS_LABEL
          : II1_LINE_LADDER_LABEL;

  const showLane = surface === "lines";
  const showYours = surface === "yours";
  const showWorlds = surface === "worlds";
  const showInbox = surface === "inbox";

  return (
    <section
      className={`ii1-line-surface ii1-line-surface--lane${showInbox ? " is-chains-room" : ""}`}
      aria-label="Line"
    >
      {!showInbox ? (
        <header className="ii1-line-surface__head">
          {viewingPeer && showYours ? (
            <button
              type="button"
              className="ii1-line-surface__back"
              onClick={() => {
                if (typeof window !== "undefined" && window.history.length > 1) {
                  window.history.back();
                  return;
                }
                selectSurface("lines");
              }}
              aria-label="Back"
            >
              Back
            </button>
          ) : null}
          <h1 className="ii1-line-surface__title">{headerTitle}</h1>
        </header>
      ) : null}

      <div className={`ii1-line-surface__body${showInbox ? " is-chains-room" : ""}`}>
        {showLane ? (
          <div className="ii1-line-surface__panel">
            <Ii1PublicLinesFeed
              viewerHandle={profileHandle}
              scope="feed"
              showComposer={false}
              focusLineId={focusLineId}
              openChain={openChain}
              active
            />
          </div>
        ) : null}

        {showYours ? (
          <div className="ii1-line-surface__panel ii1-line-surface__panel--yours">
            <Ii1PublicLinesFeed
              viewerHandle={profileHandle}
              scope="mine"
              showComposer={!viewingPeer}
              profileMode
              lineProfileHandle={lineProfileHandle}
              active
            />
          </div>
        ) : null}

        {showWorlds ? (
          <div className="ii1-line-surface__panel ii1-line-surface__panel--worlds">
            <Ii1LineWorldsFeed viewerHandle={profileHandle} active />
          </div>
        ) : null}

        {showInbox ? (
          <div className="ii1-line-surface__panel ii1-line-surface__panel--inbox">
            <Ii1ProfileMessages
              layout="sheet"
              profileHandle={profileHandle}
              peerHandle={peerHandle ?? undefined}
              vaultProjectId={vaultProjectId ?? undefined}
              isOwner
              viewerSignedIn
              embedded
              surfaceActive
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
        teardrop
        onClose={() => setDropOpen(false)}
        onShipped={() => {
          setDropOpen(false);
          setSeedBody("");
          setLineProfileHandle(null);
          // Drop lands on Line Ladder (not Yours).
          selectSurface("lines");
          window.setTimeout(() => {
            window.dispatchEvent(new CustomEvent("ii1-line-fresh-drop"));
          }, 80);
        }}
      />
    </section>
  );
}
