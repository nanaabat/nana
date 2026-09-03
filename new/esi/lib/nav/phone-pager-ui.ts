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

/** Paint the tab chrome first (Line dock pattern). URL / RSC follow. */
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

export function usePhonePagerUi(): PhonePagerUiState {
  return useSyncExternalStore(subscribePhonePagerUi, getPhonePagerUiSnapshot, () => state);
}
