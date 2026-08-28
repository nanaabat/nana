"use client";

import { useCallback, useEffect, useState } from "react";
import { Ii1ProfileMessages } from "@/components/feed/Ii1ProfileMessages";
import { Ii1PublicLinesFeed } from "@/components/feed/Ii1PublicLinesFeed";
import {
  parseIi1LineSurface,
  type Ii1LineSurfaceId,
} from "@/lib/ii1/shipped-lines";
import { readShipLineSeedFromSearch } from "@/lib/ii1/line-work-ref";

type Props = {
  profileHandle: string;
};

function readSurfaceFromUrl(): Ii1LineSurfaceId {
  if (typeof window === "undefined") return "lines";
  const params = new URLSearchParams(window.location.search);
  const { openShip } = readShipLineSeedFromSearch(params);
  if (openShip || params.get("drop") === "1" || params.get("drop") === "true") {
    return "yours";
  }
  return parseIi1LineSurface(params.get("surface") ?? params.get("tab"));
}

function writeSurfaceToUrl(surface: Ii1LineSurfaceId) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  url.searchParams.set("surface", surface);
  url.searchParams.delete("tab");
  window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
}

export function Ii1LineSurface({ profileHandle }: Props) {
  const [surface, setSurface] = useState<Ii1LineSurfaceId>("lines");

  useEffect(() => {
    setSurface(readSurfaceFromUrl());
  }, []);

  const selectSurface = useCallback((next: Ii1LineSurfaceId) => {
    setSurface(next);
    writeSurfaceToUrl(next);
  }, []);

  return (
    <section className="ii1-line-surface ii1-msgs--sheet" aria-label="Line">
      <header className="ii1-msgs__topbar">
        <div className="ii1-msgs__topbar-main">
          <h1 className="ii1-msgs__topbar-title">Line</h1>
          <p className="ii1-msgs__topbar-sub">Public feed and your voice</p>
        </div>
      </header>

      <div className="ii1-line-surface__tabs" role="tablist" aria-label="Line surfaces">
        <button
          type="button"
          role="tab"
          id="ii1-line-tab-lines"
          aria-selected={surface === "lines"}
          aria-controls="ii1-line-panel-lines"
          className={`ii1-line-surface__tab${surface === "lines" ? " is-active" : ""}`}
          onClick={() => selectSurface("lines")}
        >
          Line
        </button>
        <button
          type="button"
          role="tab"
          id="ii1-line-tab-yours"
          aria-selected={surface === "yours"}
          aria-controls="ii1-line-panel-yours"
          className={`ii1-line-surface__tab${surface === "yours" ? " is-active" : ""}`}
          onClick={() => selectSurface("yours")}
        >
          Yours
        </button>
        <button
          type="button"
          role="tab"
          id="ii1-line-tab-inbox"
          aria-selected={surface === "inbox"}
          aria-controls="ii1-line-panel-inbox"
          className={`ii1-line-surface__tab${surface === "inbox" ? " is-active" : ""}`}
          onClick={() => selectSurface("inbox")}
        >
          Inbox
        </button>
      </div>

      {surface === "lines" ? (
        <div
          id="ii1-line-panel-lines"
          role="tabpanel"
          aria-labelledby="ii1-line-tab-lines"
          className="ii1-line-surface__panel"
        >
          <Ii1PublicLinesFeed viewerHandle={profileHandle} scope="feed" showComposer={false} />
        </div>
      ) : null}

      {surface === "yours" ? (
        <div
          id="ii1-line-panel-yours"
          role="tabpanel"
          aria-labelledby="ii1-line-tab-yours"
          className="ii1-line-surface__panel"
        >
          <Ii1PublicLinesFeed viewerHandle={profileHandle} scope="mine" showComposer />
        </div>
      ) : null}

      {surface === "inbox" ? (
        <div
          id="ii1-line-panel-inbox"
          role="tabpanel"
          aria-labelledby="ii1-line-tab-inbox"
          className="ii1-line-surface__panel ii1-line-surface__panel--inbox"
        >
          <Ii1ProfileMessages
            layout="sheet"
            profileHandle={profileHandle}
            isOwner
            viewerSignedIn
            embedded
          />
        </div>
      ) : null}
    </section>
  );
}
