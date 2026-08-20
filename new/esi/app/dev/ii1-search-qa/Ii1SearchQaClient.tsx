"use client";

import { Ii1SearchMasonry } from "@/components/feed/Ii1SearchMasonry";
import type { Ii1Pin } from "@/lib/morpho/ii1-pins";
import type { Ii1MediaStep, Ii1Post } from "@/lib/morpho/post-formats";

const RED =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const GREEN =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const BLUE =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPj/HwADBwIAMCbHYQAAAABJRU5ErkJggg==";

function face(id: string, url: string, focal?: Ii1MediaStep["focal"]): Ii1MediaStep {
  return { id, url, mediaKind: "image", ...(focal ? { focal } : {}) };
}

const POST: Ii1Post = {
  id: "qa-search-work",
  aspect: "portrait",
  mediaKind: "image",
  main: face("0-0", RED, { x: 22, y: 48, zoom: 1.35 }),
  process: [
    {
      id: "s-0",
      face: face("0-0", RED, { x: 22, y: 48, zoom: 1.35 }),
      options: [
        face("0-0", RED, { x: 22, y: 48, zoom: 1.35 }),
        face("1-0", GREEN, { x: 70, y: 30, zoom: 1.2 }),
        face("2-0", BLUE),
      ],
    },
  ],
  caption: "QA collage work",
  createdAt: new Date().toISOString(),
  author: { handle: "qa-human", displayName: "QA Human" },
  feedLayout: "triptych",
  collage: "ribbon",
};

const PIN: Ii1Pin = {
  id: POST.id,
  title: "QA collage work",
  handle: "qa-human",
  displayName: "QA Human",
  src: RED,
  aspect: "portrait",
  caption: POST.caption,
};

export function Ii1SearchQaClient() {
  return (
    <Ii1SearchMasonry
      pins={[PIN]}
      posts={[POST]}
      viewerSignedIn={false}
    />
  );
}
