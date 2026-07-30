"use client";

import { useSyncExternalStore } from "react";

const STORY_CHAPTER_HASHES = new Set(["story-inherit", "story-rejoin", "story-fork"]);

function subscribe(onStoreChange: () => void) {
  window.addEventListener("hashchange", onStoreChange);
  return () => window.removeEventListener("hashchange", onStoreChange);
}

function getSnapshot() {
  const hash = window.location.hash.replace(/^#/, "");
  return STORY_CHAPTER_HASHES.has(hash);
}

function getServerSnapshot() {
  return false;
}

/** True when URL hash targets a chapter panel (inherit / rejoin / fork). */
export function useStoryChapterHash() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function isStoryChapterHash(hash: string) {
  return STORY_CHAPTER_HASHES.has(hash.replace(/^#/, ""));
}
