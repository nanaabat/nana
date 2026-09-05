"use client";

import { useSyncExternalStore } from "react";
import { lineDeepLinkSearchKeys } from "@/lib/ii1/line-profile";
import {
  phoneTabShellHref,
  type Ii1PhonePagerTabId,
} from "@/lib/nav/phone-tabs";

type PhonePagerUiState = {
  /** Tab chrome + keep-alive panel currently shown. */
  displayTabId: Ii1PhonePagerTabId | null;
  /** Unused: warm no longer walks URLs. Kept so old callers compile. */
  warming: boolean;
  /** Latest tab the user asked for (shell href). */
  userTargetHref: string | null;
  /**
   * IG/Snap-style stack room over the five tabs (Create / Insights).
   * Not a bottom tab: full-screen room, Back closes the stack.
   */
  stackId: Ii1PhoneStackId | null;
};

export type Ii1PhoneStackId = "create" | "insights";

let state: PhonePagerUiState = {
  displayTabId: null,
  warming: false,
  userTargetHref: null,
  stackId: null,
};

/** Tabs whose React panels are already mounted (RSC cache or client panel). */
const cachedTabIds = new Set<Ii1PhonePagerTabId>();

const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function getPhonePagerUiSnapshot(): PhonePagerUiState {
  return state;
}

export function subscribePhonePagerUi(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setPhonePagerDisplayTab(id: Ii1PhonePagerTabId | null): void {
  if (state.displayTabId === id) return;
  state = { ...state, displayTabId: id };
  emit();
}

export function setPhonePagerWarming(warming: boolean): void {
  if (state.warming === warming) return;
  state = { ...state, warming };
  emit();
}

export function notePhonePagerUserTarget(href: string): void {
  const path = href.split(/[?#]/)[0] || href;
  state = { ...state, userTargetHref: path };
  emit();
}

/** Paint the tab chrome first (Line dock pattern). */
export function requestPhonePagerTab(id: Ii1PhonePagerTabId, href?: string): void {
  const shell = href?.includes("tab=") || href === "/explore" ? href : phoneTabShellHref(id);
  if (state.displayTabId === id && state.userTargetHref === shell) return;
  state = { ...state, displayTabId: id, userTargetHref: shell, warming: false };
  emit();
}

export function takePhonePagerUserTarget(): string | null {
  const href = state.userTargetHref;
  if (!href) return null;
  state = { ...state, userTargetHref: null };
  emit();
  return href;
}

export function notePhonePagerTabCached(id: Ii1PhonePagerTabId, cached: boolean): void {
  const had = cachedTabIds.has(id);
  if (cached && !had) {
    cachedTabIds.add(id);
    emit();
  } else if (!cached && had) {
    cachedTabIds.delete(id);
    emit();
  }
}

export function isPhonePagerTabCached(id: Ii1PhonePagerTabId): boolean {
  return cachedTabIds.has(id);
}

/**
 * Line dock URL write: stay on `/explore`, flip `?tab=` only.
 * Never writes `/explore/profile` (pathname hop = website feel).
 *
 * When normalizing `/explore/line?surface=yours&handle=…` into the shell, keep Line
 * deep-link params so username → Line Profile is not wiped back to Ladder.
 */
export function replacePhonePagerTabUrl(
  id: Ii1PhonePagerTabId,
  opts?: { keepLineParams?: boolean },
): void {
  if (typeof window === "undefined") return;
  const want = phoneTabShellHref(id);
  const next = new URL(want, window.location.origin);
  const cur = new URL(window.location.href);
  if (id === "messages" && opts?.keepLineParams) {
    for (const key of lineDeepLinkSearchKeys()) {
      const v = cur.searchParams.get(key);
      if (v) next.searchParams.set(key, v);
    }
  }
  const curPath = cur.pathname.replace(/\/$/, "") || "/";
  const wantPath = next.pathname.replace(/\/$/, "") || "/";
  if (curPath === wantPath && cur.search === next.search) return;
  window.history.replaceState(
    { ...(window.history.state as object), ii1PhoneTab: id },
    "",
    `${next.pathname}${next.search}`,
  );
}

/**
 * Line-shaped bottom tab switch: paint + `?tab=` replaceState.
 * Never calls Next router. Panels mount in keep-alive like Line dock.
 * Clears Line deep-links (fresh Line tab), unlike path normalization.
 */
export function switchPhonePagerTab(id: Ii1PhonePagerTabId): void {
  requestPhonePagerTab(id);
  replacePhonePagerTabUrl(id, { keepLineParams: false });
  // Closing a stack room when hopping tabs (IG: leave camera when tapping Home).
  if (state.stackId) {
    state = { ...state, stackId: null };
  }
  if (typeof window !== "undefined") {
    const url = new URL(window.location.href);
    if (url.searchParams.has("stack")) {
      url.searchParams.delete("stack");
      window.history.replaceState(
        { ...(window.history.state as object), ii1PhoneTab: id },
        "",
        `${url.pathname}${url.search}`,
      );
    }
    const ev =
      typeof PopStateEvent !== "undefined"
        ? new PopStateEvent("popstate")
        : new Event("popstate");
    window.dispatchEvent(ev);
  }
  emit();
}

function readStackFromLocation(): Ii1PhoneStackId | null {
  if (typeof window === "undefined") return null;
  const raw = new URLSearchParams(window.location.search).get("stack");
  if (raw === "create" || raw === "insights") return raw;
  return null;
}

/** Sync stack room from URL (Back / share deep link). */
export function syncPhoneStackFromLocation(): void {
  const next = readStackFromLocation();
  if (state.stackId === next) return;
  state = { ...state, stackId: next };
  emit();
}

/**
 * Open Create as a stack room over the five tabs (Snap camera / IG +).
 * Insights hard-navigates (server page). Create stays on `/explore?…&stack=create`.
 */
export function openPhoneStackRoom(id: Ii1PhoneStackId): void {
  if (typeof window === "undefined") return;

  if (id === "insights") {
    window.location.assign("/explore/insights");
    return;
  }

  const path = window.location.pathname.replace(/\/$/, "") || "/";
  const onShell =
    path === "/explore" ||
    path === "/explore/profile" ||
    path === "/explore/line" ||
    path === "/explore/search" ||
    path === "/explore/discover";

  if (!onShell) {
    window.location.assign("/explore/create");
    return;
  }

  if (path !== "/explore") {
    const tab =
      path.includes("profile")
        ? "profile"
        : path.includes("line")
          ? "line"
          : path.includes("search")
            ? "search"
            : path.includes("discover")
              ? "chronicle"
              : "profile";
    window.location.assign(`/explore?tab=${tab}&stack=create`);
    return;
  }

  const url = new URL(window.location.href);
  if (!url.searchParams.get("tab") && state.displayTabId && state.displayTabId !== "home") {
    const q =
      state.displayTabId === "messages"
        ? "line"
        : state.displayTabId === "explore"
          ? "chronicle"
          : state.displayTabId;
    url.searchParams.set("tab", q);
  }
  if (!url.searchParams.get("tab")) {
    url.searchParams.set("tab", "profile");
  }
  url.searchParams.set("stack", "create");
  state = {
    ...state,
    stackId: "create",
    displayTabId: state.displayTabId ?? "profile",
  };
  window.history.pushState(
    { ...(window.history.state as object), ii1PhoneStack: "create" },
    "",
    `${url.pathname}${url.search}`,
  );
  emit();
}

export function closePhoneStackRoom(): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  url.searchParams.delete("stack");
  state = { ...state, stackId: null };
  window.history.pushState(
    { ...(window.history.state as object), ii1PhoneStack: null },
    "",
    `${url.pathname}${url.search}`,
  );
  emit();
}

export function usePhonePagerUi(): PhonePagerUiState {
  return useSyncExternalStore(subscribePhonePagerUi, getPhonePagerUiSnapshot, () => state);
}
