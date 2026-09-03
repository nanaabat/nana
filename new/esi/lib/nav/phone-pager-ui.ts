"use client";

import { useSyncExternalStore } from "react";
import type { Ii1PhonePagerTabId } from "@/lib/nav/phone-tabs";

type PhonePagerUiState = {
  /** Tab chrome + keep-alive panel currently shown. */
  displayTabId: Ii1PhonePagerTabId | null;
  /** Unused: warm no longer walks URLs. Kept so old callers compile. */
  warming: boolean;
  /** Latest tab the user asked for. */
  userTargetHref: string | null;
};

let state: PhonePagerUiState = {
  displayTabId: null,
  warming: false,
  userTargetHref: null,
};

/** Tabs whose React panels are already mounted in keep-alive. */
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
export function requestPhonePagerTab(id: Ii1PhonePagerTabId, href: string): void {
  const path = href.split(/[?#]/)[0] || href;
  if (state.displayTabId === id && state.userTargetHref === path) return;
  state = { ...state, displayTabId: id, userTargetHref: path, warming: false };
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

/** Line dock URL write: replaceState only. No Next router. */
export function replacePhonePagerTabUrl(href: string): void {
  if (typeof window === "undefined") return;
  const path = href.split(/[?#]/)[0] || href;
  const next = new URL(path, window.location.origin);
  const cur = window.location.pathname.replace(/\/$/, "") || "/";
  const want = next.pathname.replace(/\/$/, "") || "/";
  if (cur === want && window.location.search === next.search) return;
  window.history.replaceState(
    { ...(window.history.state as object), ii1PhoneTab: true },
    "",
    `${next.pathname}${next.search}${next.hash}`,
  );
}

/**
 * Line-shaped bottom tab switch:
 * - Always paint chrome first.
 * - If the panel is already mounted, only replaceState (no router navigation).
 * - First visit soft-fills via navigate once so keep-alive can cache the panel.
 */
export function switchPhonePagerTab(
  id: Ii1PhonePagerTabId,
  href: string,
  opts: { navigate: (href: string) => void },
): void {
  requestPhonePagerTab(id, href);
  if (isPhonePagerTabCached(id)) {
    replacePhonePagerTabUrl(href);
    return;
  }
  opts.navigate(href);
}

export function usePhonePagerUi(): PhonePagerUiState {
  return useSyncExternalStore(subscribePhonePagerUi, getPhonePagerUiSnapshot, () => state);
}
