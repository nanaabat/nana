"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Ii1LaunchSplash } from "@/components/brand/Ii1LaunchSplash";
import { ExploreTimeMachineFeed } from "@/components/explore/ExploreTimeMachineFeed";
import { Ii1DesktopShell, type Ii1NavId } from "@/components/feed/Ii1DesktopShell";
import { Ii1ProfileView } from "@/components/feed/Ii1ProfileView";
import { Ii1SearchMasonry } from "@/components/feed/Ii1SearchMasonry";
import type { Ii1Pin } from "@/lib/morpho/ii1-pins";
import { momentsToIi1Posts } from "@/lib/morpho/moment-to-ii1";
import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";
import type { ShapedExploreItem } from "@/lib/social/relationship-feed";

type Props = {
  feedItems: ExploreFeedItem[] | ShapedExploreItem[];
  searchPins: Ii1Pin[];
  viewerHandle?: string | null;
  viewerSignedIn?: boolean;
  initialLikedIds?: string[];
  initialSavedIds?: string[];
  initialRepostedIds?: string[];
};

function PhonePanel({
  title,
  body,
  href,
  cta,
}: {
  title: string;
  body: string;
  href: string;
  cta: string;
}) {
  return (
    <div className="ii1-phone-panel">
      <h2 className="ii1-phone-panel__title">{title}</h2>
      <p className="ii1-phone-panel__body">{body}</p>
      <Link href={href} className="ii1-phone-panel__cta">
        {cta}
      </Link>
    </div>
  );
}

/** Design surface: II.I iPhone app in a device frame, backed by the live explore feed. */
export function Ii1IphonePreview({
  feedItems,
  searchPins,
  viewerHandle = null,
  viewerSignedIn = false,
  initialLikedIds,
  initialSavedIds,
  initialRepostedIds,
}: Props) {
  const [tab, setTab] = useState<Ii1NavId>("home");
  const previewHandle = viewerHandle?.trim() || "ii1";

  let body: ReactNode;
  if (tab === "search") {
    body = <Ii1SearchMasonry pins={searchPins} posts={momentsToIi1Posts(feedItems)} />;
  } else if (tab === "messages") {
    body = (
      <PhonePanel
        title="Line"
        body="Chains and threads open as a phone sheet in the live Line tab."
        href="/explore/line"
        cta="Open Line"
      />
    );
  } else if (tab === "explore") {
    body = (
      <PhonePanel
        title="Chronicle"
        body="Reels-style vault feed. Open Chronicle or Fork to take project CAD."
        href="/explore/discover"
        cta="Open Chronicle"
      />
    );
  } else if (tab === "profile") {
    body = (
      <Ii1ProfileView
        demo
        layout="stacked"
        isOwner
        viewerSignedIn={viewerSignedIn}
        profile={{
          handle: previewHandle,
          displayName: previewHandle,
          tagline: "Phone home preview",
          bio: "Tap a grid post to open Posts inside this frame.",
        }}
      />
    );
  } else if (tab === "create") {
    body = (
      <PhonePanel
        title="Create"
        body="Publish a moment from your Time Machine vault. Opens the live Create tab."
        href="/explore/create"
        cta="Open Create"
      />
    );
  } else {
    body = (
      <ExploreTimeMachineFeed
        items={feedItems}
        viewerHandle={viewerHandle}
        viewerSignedIn={viewerSignedIn}
        initialLikedIds={initialLikedIds}
        initialSavedIds={initialSavedIds}
        initialRepostedIds={initialRepostedIds}
      />
    );
  }

  return (
    <div className="ii1-phone-stage">
      <div className="ii1-phone-stage__copy">
        <h1>II.I</h1>
        <p>
          iPhone shell for Explore: top bar, bottom tabs (Ladder · Search · Create · Activity ·
          Profile), and the live Ladder feed inside the frame.
        </p>
        <div className="ii1-phone-stage__links">
          <Link href="/explore/install">Install on phone</Link>
          <Link href="/explore">Open live feed</Link>
          <Link href="/explore/search">Search</Link>
          <Link href="/explore/profile">Profile</Link>
        </div>
      </div>

      <div className="ii1-iphone" aria-label="II.I iPhone">
        <div className="ii1-iphone__screen">
          <div className="ii1-iphone__notch" aria-hidden />
          <div className="ii1-iphone__status" aria-hidden>
            <span>9:41</span>
            <span>II.I</span>
          </div>
          <div className="ii1-iphone__app">
            <Ii1LaunchSplash phonePreview force />
            <Ii1DesktopShell phonePreview active={tab} onPhoneTabSelect={setTab}>
              {body}
            </Ii1DesktopShell>
          </div>
          <div className="ii1-iphone__home" aria-hidden />
        </div>
      </div>
    </div>
  );
}
