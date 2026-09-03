import { shouldBeginDockReposition } from "@/lib/ui/dock-gesture";
import {
  II1_PHONE_PAGER_TABS,
  phonePagerIndex,
} from "@/lib/nav/phone-tabs";

/**
 * Chrome that always owns the gesture: docks, tab bar, fields, overlays.
 * Screen-edge swipe cannot start here.
 */
export const PHONE_PAGE_SWIPE_HARD_BLOCK_SELECTOR = [
  ".ii1-line-dock",
  ".ii1-search-dock",
  ".ii1-phone-tabs",
  ".ii1-post-sheet",
  ".ii1-comments",
  ".ii1-create",
  ".ii1-phone-cam",
  ".ii1-send-dm",
  "input",
  "textarea",
  "select",
  "[contenteditable=true]",
].join(", ");

/**
 * Surfaces that own horizontal (carousel / process / chat / strips).
 * Single-image posts are not listed: Instagram rule, swipe changes tabs.
 * Screen-edge swipe can start even on these.
 */
export const PHONE_PAGE_SWIPE_CONTENT_BLOCK_SELECTOR = [
  ".ii1-triptych",
  ".ii1-process__x-stack",
  ".ii1-process__strips",
  ".ii1-search__strip",
  ".ii1-search__tabs",
  ".ii1-search__band--branch",
  ".ii1-search__band-track",
  ".ii1-profile__tabs",
  ".ii1-msgs__friend-lines",
  ".ii1-msgs__log",
  ".ii1-msgs__pane",
  ".ii1-msgs__compose",
  ".ii1-msgs--sheet",
].join(", ");

/** Combined list for tests and docs. Lane stages are checked in JS. */
export const PHONE_PAGE_SWIPE_BLOCK_SELECTOR = [
  PHONE_PAGE_SWIPE_HARD_BLOCK_SELECTOR,
  PHONE_PAGE_SWIPE_CONTENT_BLOCK_SELECTOR,
].join(", ");

/** Left/right px that always starts a tab swipe (Snapchat escape). */
export const PHONE_PAGE_SWIPE_EDGE_PX = 28;

/** Pixels of movement before locking to X or Y. */
export const PHONE_PAGE_SWIPE_AXIS_PX = 8;

/** Snap when the finger covers this fraction of the page width. */
export const PHONE_PAGE_SWIPE_SNAP_RATIO = 0.28;

/** Flick snap: px per ms, signed with dx. */
export const PHONE_PAGE_SWIPE_VELOCITY_PX_PER_MS = 0.45;

/** Resistance when there is no adjacent page. */
export const PHONE_PAGE_SWIPE_EDGE_RESIST = 0.28;

export const PHONE_PAGE_SWIPE_SNAP_MS = 280;

export function isPhonePageSwipeSkipPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return (
    pathname.startsWith("/explore/create") ||
    pathname.startsWith("/m/") ||
    pathname.startsWith("/portfolio/post")
  );
}

export function lockPhonePageSwipeAxis(
  dx: number,
  dy: number,
  slopPx: number = PHONE_PAGE_SWIPE_AXIS_PX,
): "x" | "y" | null {
  if (Math.abs(dx) < slopPx && Math.abs(dy) < slopPx) return null;
  return Math.abs(dx) > Math.abs(dy) ? "x" : "y";
}

export function isPhonePageSwipeEdgeStart(
  clientX: number,
  viewportWidth: number,
  edgePx: number = PHONE_PAGE_SWIPE_EDGE_PX,
): boolean {
  if (viewportWidth <= 0) return false;
  return clientX <= edgePx || clientX >= viewportWidth - edgePx;
}

function isDomElement(target: EventTarget | null): target is Element {
  return typeof Element !== "undefined" && target instanceof Element;
}

function targetIsHardSwipeBlocked(target: EventTarget | null): boolean {
  if (!isDomElement(target)) return false;
  return Boolean(target.closest(PHONE_PAGE_SWIPE_HARD_BLOCK_SELECTOR));
}

function targetOwnsHorizontalContent(target: EventTarget | null): boolean {
  if (!isDomElement(target)) return false;
  const stage = target.closest(".ii1-post__stage");
  if (stage && stage.closest(".ii1-post--lanes")) return true;
  return Boolean(target.closest(PHONE_PAGE_SWIPE_CONTENT_BLOCK_SELECTOR));
}

/**
 * Instagram: single photos do not block tab swipe.
 * Snapchat: screen edge still pages even on a carousel.
 */
export function targetIsPhonePageSwipeBlocked(
  target: EventTarget | null,
  clientX?: number,
  viewportWidth?: number,
): boolean {
  if (targetIsHardSwipeBlocked(target)) return true;
  const onEdge =
    clientX != null &&
    viewportWidth != null &&
    isPhonePageSwipeEdgeStart(clientX, viewportWidth);
  if (onEdge) return false;
  return targetOwnsHorizontalContent(target);
}

export function shouldIgnorePhonePageSwipe(input: {
  pointerCount: number;
  startedOnBlocked: boolean;
  immersiveOpen: boolean;
  skipRoute: boolean;
  pagerIndex: number;
}): boolean {
  if (input.pointerCount !== 1) return true;
  if (input.startedOnBlocked) return true;
  if (input.immersiveOpen) return true;
  if (input.skipRoute) return true;
  if (input.pagerIndex < 0) return true;
  return false;
}

/** Two-finger touch is dock move. One-finger touch is page swipe. */
export function pageSwipeConflictsWithDockDrag(input: {
  pointerType: string;
  pointerCount: number;
}): boolean {
  return shouldBeginDockReposition({
    pointerType: input.pointerType,
    activePointerCount: input.pointerCount,
  });
}

export function rubberBandPageSwipeDx(dx: number, index: number, count: number): number {
  if (count <= 0) return 0;
  const atStart = index <= 0 && dx > 0;
  const atEnd = index >= count - 1 && dx < 0;
  if (atStart || atEnd) return dx * PHONE_PAGE_SWIPE_EDGE_RESIST;
  return dx;
}

/**
 * Negative dx (finger left) advances to the next tab.
 * Positive dx (finger right) goes to the previous tab.
 */
export function snapPhonePageDelta(input: {
  dx: number;
  dtMs: number;
  width: number;
  index: number;
  count: number;
}): -1 | 0 | 1 {
  const { dx, dtMs, width, index, count } = input;
  if (width <= 0 || count <= 0 || index < 0) return 0;
  const velocity = dtMs > 0 ? dx / dtMs : 0;
  const passedRatio = Math.abs(dx) >= width * PHONE_PAGE_SWIPE_SNAP_RATIO;
  const flicked = Math.abs(velocity) >= PHONE_PAGE_SWIPE_VELOCITY_PX_PER_MS;
  let delta: -1 | 0 | 1 = 0;
  if (passedRatio || flicked) {
    delta = dx < 0 ? 1 : -1;
  }
  const next = index + delta;
  if (next < 0 || next >= count) return 0;
  return delta;
}

export function peekPageTranslateX(
  dragDx: number,
  width: number,
  direction: -1 | 1,
): number {
  return dragDx + direction * width;
}

export function phonePagerCount(): number {
  return II1_PHONE_PAGER_TABS.length;
}

export function phonePagerTabIdAt(index: number) {
  if (index < 0 || index >= II1_PHONE_PAGER_TABS.length) return null;
  return II1_PHONE_PAGER_TABS[index]?.id ?? null;
}

export { phonePagerIndex };
