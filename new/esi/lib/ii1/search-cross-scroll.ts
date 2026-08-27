/** Dual-axis Search: native X on branch rows, Y on the page / phone-frame scroller. */

const AXIS_SLOP_PX = 8;

export function searchGestureAxis(dx: number, dy: number, slop = AXIS_SLOP_PX): "x" | "y" | null {
  if (Math.abs(dx) < slop && Math.abs(dy) < slop) return null;
  return Math.abs(dx) > Math.abs(dy) ? "x" : "y";
}

export function verticalWheelDelta(e: { deltaX: number; deltaY: number; deltaMode?: number; ctrlKey?: boolean; metaKey?: boolean }): number | null {
  if (e.ctrlKey || e.metaKey) return null;
  if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return null;
  if (e.deltaY === 0) return null;
  const line = e.deltaMode === 1 ? 16 : 1;
  return e.deltaY * line;
}

export function nearestSearchYScroller(from: Element): HTMLElement | Window {
  const frame = from.closest(".ii1-app--phone-preview") ?? from.closest(".ii1-iphone__app");
  if (frame) {
    const body = frame.querySelector(".ii1-app__body");
    if (body instanceof HTMLElement) return body;
  }
  return window;
}

function scrollYBy(scroller: HTMLElement | Window, dy: number) {
  if (scroller instanceof HTMLElement) {
    scroller.scrollTop += dy;
    return;
  }
  scroller.scrollBy(0, dy);
}

/** Forward vertical pan/wheel to the page (or phone-frame body) while rows keep native X. */
export function bindSearchCrossScroll(root: HTMLElement): () => void {
  let startX = 0;
  let startY = 0;
  let lastY = 0;
  let axis: "x" | "y" | null = null;
  let scroller: HTMLElement | Window = window;

  function isBranchTrack(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return false;
    return Boolean(
      target.closest(".ii1-search__band--branch") ||
        target.closest(".ii1-search__band-track:not(.ii1-search__band-track--spine)"),
    );
  }

  function onWheel(e: WheelEvent) {
    if (!isBranchTrack(e.target)) return;
    const dy = verticalWheelDelta(e);
    if (dy == null) return;
    e.preventDefault();
    scrollYBy(nearestSearchYScroller(root), dy);
  }

  function onTouchStart(e: TouchEvent) {
    const t = e.touches[0];
    if (!t || !isBranchTrack(e.target)) return;
    startX = t.clientX;
    startY = t.clientY;
    lastY = t.clientY;
    axis = null;
    scroller = nearestSearchYScroller(root);
  }

  function onTouchMove(e: TouchEvent) {
    const t = e.touches[0];
    if (!t || axis === "x") return;
    if (axis == null) {
      axis = searchGestureAxis(t.clientX - startX, t.clientY - startY);
      if (axis !== "y") return;
    }
    if (axis !== "y") return;
    const dy = lastY - t.clientY;
    lastY = t.clientY;
    if (dy === 0) return;
    if (e.cancelable) e.preventDefault();
    scrollYBy(scroller, dy);
  }

  function onTouchEnd() {
    axis = null;
  }

  root.addEventListener("wheel", onWheel, { passive: false, capture: true });
  root.addEventListener("touchstart", onTouchStart, { passive: true, capture: true });
  root.addEventListener("touchmove", onTouchMove, { passive: false, capture: true });
  root.addEventListener("touchend", onTouchEnd, { passive: true, capture: true });
  root.addEventListener("touchcancel", onTouchEnd, { passive: true, capture: true });

  return () => {
    root.removeEventListener("wheel", onWheel, true);
    root.removeEventListener("touchstart", onTouchStart, true);
    root.removeEventListener("touchmove", onTouchMove, true);
    root.removeEventListener("touchend", onTouchEnd, true);
    root.removeEventListener("touchcancel", onTouchEnd, true);
  };
}
