"use client";

import { useSyncExternalStore } from "react";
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
};

let state: PhonePagerUiState = {
  displayTabId: null,
  warming: false,
  userTargetHref: null,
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
 */
export function replacePhonePagerTabUrl(id: Ii1PhonePagerTabId): void {
  if (typeof window === "undefined") return;
  const want = phoneTabShellHref(id);
  const next = new URL(want, window.location.origin);
  const curPath = window.location.pathname.replace(/\/$/, "") || "/";
  const wantPath = next.pathname.replace(/\/$/, "") || "/";
  if (curPath === wantPath && window.location.search === next.search) return;
  window.history.replaceState(
    { ...(window.history.state as object), ii1PhoneTab: id },
    "",
    `${next.pathname}${next.search}`,
  );
}

/**
 * Line-shaped bottom tab switch: paint + `?tab=` replaceState.
 * Never calls Next router. Panels mount in keep-alive like Line dock.
 */
export function switchPhonePagerTab(id: Ii1PhonePagerTabId): void {
  requestPhonePagerTab(id);
  replacePhonePagerTabUrl(id);
}

export function usePhonePagerUi(): PhonePagerUiState {
  return useSyncExternalStore(subscribePhonePagerUi, getPhonePagerUiSnapshot, () => state);
}
