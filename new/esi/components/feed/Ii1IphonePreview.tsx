"use client";

import Link from "next/link";
import { Ii1DesktopShell } from "@/components/feed/Ii1DesktopShell";
import { Ii1SearchMasonry } from "@/components/feed/Ii1SearchMasonry";
import type { Ii1Pin } from "@/lib/morpho/ii1-pins";

const DEMO_PINS: Ii1Pin[] = [
  {
    id: "ph1",
    title: "Pavilion at dusk",
    handle: "archivist",
    displayName: "The Archivist",
    src: "/ii1/demo/hero-pavilion.png",
    aspect: "landscape",
    caption: "Isolation as a form. Silence as material.",
  },
  {
    id: "ph2",
    title: "Atelier finish",
    handle: "ateliermora",
    displayName: "Atelier Mora",
    src: "/ii1/demo/hero-atelier.png",
    aspect: "portrait",
    caption: "Couture merge on one process line.",
  },
  {
    id: "ph3",
    title: "Fork the chapter",
    handle: "studioii",
    src: "/product/chapters/fork.png",
    aspect: "portrait",
    caption: "Story format — fork, inherit, rejoin.",
  },
  {
    id: "ph4",
    title: "Complete looks",
    handle: "ateliermora",
    src: "/product/fashion-merge/04-complete-looks.png",
    aspect: "portrait",
  },
  {
    id: "ph5",
    title: "Rewind v40",
    handle: "neoworld",
    src: "/product/game-world/01-rewind-v40.png",
    aspect: "landscape",
  },
  {
    id: "ph6",
    title: "Portfolio spread",
    handle: "nanaabat",
    src: "/ii1/portfolio/pages/page-04.jpg",
    aspect: "landscape",
    caption: "Flip the book on II.I.",
  },
];

/** Design surface: II.I iPhone app in a device frame. */
export function Ii1IphonePreview() {
  return (
    <div className="ii1-phone-stage">
      <div className="ii1-phone-stage__copy">
        <h1>II.I · iPhone</h1>
        <p>
          Phone-first shell — top bar, bottom tabs (Home · Search · Create · Activity · Profile).
          Expand any design to fork it into your own Time Machine vault — GitHub-style, for process.
        </p>
        <div className="ii1-phone-stage__links">
          <Link href="/explore">Open live feed</Link>
          <Link href="/explore/search">Search</Link>
          <Link href="/explore/profile">Profile</Link>
        </div>
      </div>

      <div className="ii1-iphone" aria-label="iPhone preview">
        <div className="ii1-iphone__screen">
          <div className="ii1-iphone__notch" aria-hidden />
          <div className="ii1-iphone__status" aria-hidden>
            <span>9:41</span>
            <span>II.I</span>
          </div>
          <div className="ii1-iphone__app">
            <Ii1DesktopShell phonePreview active="search">
              <Ii1SearchMasonry pins={DEMO_PINS} />
            </Ii1DesktopShell>
          </div>
          <div className="ii1-iphone__home" aria-hidden />
        </div>
      </div>
    </div>
  );
}
