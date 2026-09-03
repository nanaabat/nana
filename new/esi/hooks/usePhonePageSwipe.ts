"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";

import {
  adjacentPhonePagerTab,
  type Ii1PhonePagerTabId,
} from "@/lib/nav/phone-tabs";
import {
  isPhonePageSwipeSkipPath,
  lockPhonePageSwipeAxis,
  pageSwipeConflictsWithDockDrag,
  peekPageTranslateX,
  PHONE_PAGE_SWIPE_SNAP_MS,
  phonePagerCount,
  phonePagerIndex,
  rubberBandPageSwipeDx,
  shouldIgnorePhonePageSwipe,
  snapPhonePageDelta,
  targetIsPhonePageSwipeBlocked,
} from "@/lib/ui/phone-page-swipe";

type CommitFn = (href: string, id: Ii1PhonePagerTabId) => void;

type Options = {
  enabled: boolean;
  currentId: string | null;
  pathname: string | null;
  stageRef: RefObject<HTMLElement | null>;
  peekRef: RefObject<HTMLElement | null>;
  onCommit: CommitFn;
};

export type PhonePagePeek = {
  id: Ii1PhonePagerTabId;
  href: string;
  label: string;
  direction: -1 | 1;
};

function stageWidth(stage: HTMLElement | null): number {
  if (stage && stage.clientWidth > 0) return stage.clientWidth;
  if (typeof window === "undefined") return 0;
  return window.innerWidth;
}

function applyTransforms(
  stage: HTMLElement | null,
  peek: HTMLElement | null,
  dx: number,
  width: number,
  peekDir: -1 | 0 | 1,
  animate: boolean,
) {
  const transition = animate
    ? `transform ${PHONE_PAGE_SWIPE_SNAP_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`
    : "none";
  if (stage) {
    stage.style.transition = transition;
    stage.style.transform = dx === 0 ? "none" : `translate3d(${dx}px,0,0)`;
  }
  if (peek && peekDir !== 0) {
    peek.style.transition = transition;
    peek.style.transform = `translate3d(${peekPageTranslateX(dx, width, peekDir)}px,0,0)`;
  }
}

export function usePhonePageSwipe({
  enabled,
  currentId,
  pathname,
  stageRef,
  peekRef,
  onCommit,
}: Options) {
  const [peek, setPeek] = useState<PhonePagePeek | null>(null);
  const [swiping, setSwiping] = useState(false);
  const originRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const axisRef = useRef<"x" | "y" | null>(null);
  const dxRef = useRef(0);
  const peekDirRef = useRef<-1 | 0 | 1>(0);
  const snappingRef = useRef(false);
  const onCommitRef = useRef(onCommit);
  const currentIdRef = useRef(currentId);
  const pathnameRef = useRef(pathname);

  onCommitRef.current = onCommit;
  currentIdRef.current = currentId;
  pathnameRef.current = pathname;

  useLayoutEffect(() => {
    if (!peek) return;
    applyTransforms(
      stageRef.current,
      peekRef.current,
      dxRef.current,
      stageWidth(stageRef.current),
      peek.direction,
      false,
    );
  }, [peek, peekRef, stageRef]);

  useLayoutEffect(() => {
    dxRef.current = 0;
    peekDirRef.current = 0;
    snappingRef.current = false;
    originRef.current = null;
    axisRef.current = null;
    document.documentElement.classList.remove("ii1-phone-pager-swiping");
    applyTransforms(stageRef.current, peekRef.current, 0, 0, 0, false);
    setPeek(null);
    setSwiping(false);
  }, [currentId, peekRef, stageRef]);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    function clearGesture() {
      originRef.current = null;
      axisRef.current = null;
      dxRef.current = 0;
      peekDirRef.current = 0;
      snappingRef.current = false;
      document.documentElement.classList.remove("ii1-phone-pager-swiping");
      applyTransforms(stageRef.current, peekRef.current, 0, 0, 0, false);
      setPeek(null);
      setSwiping(false);
    }

    function onTouchStart(e: TouchEvent) {
      if (snappingRef.current) return;
      if (e.touches.length !== 1) {
        if (axisRef.current === "x") clearGesture();
        return;
      }
      if (
        pageSwipeConflictsWithDockDrag({
          pointerType: "touch",
          pointerCount: e.touches.length,
        })
      ) {
        return;
      }
      const pagerIndex = phonePagerIndex(currentIdRef.current);
      const touch = e.touches[0];
      if (
        shouldIgnorePhonePageSwipe({
          pointerCount: e.touches.length,
          startedOnBlocked: targetIsPhonePageSwipeBlocked(
            e.target,
            touch?.clientX,
            window.innerWidth,
          ),
          immersiveOpen: document.documentElement.classList.contains("ii1-immersive-open"),
          skipRoute: isPhonePageSwipeSkipPath(pathnameRef.current),
          pagerIndex,
        })
      ) {
        originRef.current = null;
        return;
      }
      const t = e.touches[0];
      if (!t) return;
      originRef.current = { x: t.clientX, y: t.clientY, t: e.timeStamp };
      axisRef.current = null;
      dxRef.current = 0;
      peekDirRef.current = 0;
    }

    function onTouchMove(e: TouchEvent) {
      if (snappingRef.current) return;
      if (e.touches.length !== 1) {
        if (axisRef.current === "x") clearGesture();
        return;
      }
      const origin = originRef.current;
      const t = e.touches[0];
      if (!origin || !t) return;
      const dx = t.clientX - origin.x;
      const dy = t.clientY - origin.y;
      if (axisRef.current == null) {
        axisRef.current = lockPhonePageSwipeAxis(dx, dy);
        if (axisRef.current !== "x") return;
        const dir: -1 | 1 = dx < 0 ? 1 : -1;
        const next = adjacentPhonePagerTab(currentIdRef.current, dir);
        if (!next) {
          axisRef.current = "x";
          peekDirRef.current = 0;
        } else {
          peekDirRef.current = dir;
          setPeek({
            id: next.id,
            href: next.href,
            label: next.label,
            direction: dir,
          });
        }
        setSwiping(true);
        document.documentElement.classList.add("ii1-phone-pager-swiping");
      }
      if (axisRef.current !== "x") return;
      if (e.cancelable) e.preventDefault();
      const dir: -1 | 1 = dx < 0 ? 1 : -1;
      if (dir !== peekDirRef.current) {
        const next = adjacentPhonePagerTab(currentIdRef.current, dir);
        if (!next) {
          peekDirRef.current = 0;
          setPeek(null);
        } else {
          peekDirRef.current = dir;
          setPeek({
            id: next.id,
            href: next.href,
            label: next.label,
            direction: dir,
          });
        }
      }
      const index = phonePagerIndex(currentIdRef.current);
      const width = stageWidth(stageRef.current);
      const banded = rubberBandPageSwipeDx(dx, index, phonePagerCount());
      dxRef.current = banded;
      applyTransforms(
        stageRef.current,
        peekRef.current,
        banded,
        width,
        peekDirRef.current,
        false,
      );
    }

    function finishSnap(delta: -1 | 0 | 1) {
      const width = stageWidth(stageRef.current);
      const targetDx = delta === 0 ? 0 : delta > 0 ? -width : width;
      const peekDir = peekDirRef.current;
      snappingRef.current = true;
      applyTransforms(stageRef.current, peekRef.current, targetDx, width, peekDir, true);

      const commitId =
        delta === 0 ? null : adjacentPhonePagerTab(currentIdRef.current, delta);

      window.setTimeout(() => {
        if (commitId) {
          const fromId = currentIdRef.current;
          onCommitRef.current(commitId.href, commitId.id);
          window.setTimeout(() => {
            if (currentIdRef.current === fromId && snappingRef.current) clearGesture();
          }, 1600);
          return;
        }
        clearGesture();
      }, PHONE_PAGE_SWIPE_SNAP_MS + 16);
    }

    function onTouchEnd(e: TouchEvent) {
      if (snappingRef.current) return;
      const origin = originRef.current;
      if (!origin || axisRef.current !== "x") {
        originRef.current = null;
        axisRef.current = null;
        return;
      }
      const t = e.changedTouches[0];
      const dtMs = Math.max(1, (t ? e.timeStamp : origin.t) - origin.t);
      const dx = dxRef.current;
      const index = phonePagerIndex(currentIdRef.current);
      const delta = snapPhonePageDelta({
        dx,
        dtMs,
        width: stageWidth(stageRef.current),
        index,
        count: phonePagerCount(),
      });
      finishSnap(delta);
    }

    document.addEventListener("touchstart", onTouchStart, { passive: true, capture: true });
    document.addEventListener("touchmove", onTouchMove, { passive: false, capture: true });
    document.addEventListener("touchend", onTouchEnd, { passive: true, capture: true });
    document.addEventListener("touchcancel", onTouchEnd, { passive: true, capture: true });
    return () => {
      document.removeEventListener("touchstart", onTouchStart, true);
      document.removeEventListener("touchmove", onTouchMove, true);
      document.removeEventListener("touchend", onTouchEnd, true);
      document.removeEventListener("touchcancel", onTouchEnd, true);
      document.documentElement.classList.remove("ii1-phone-pager-swiping");
    };
  }, [enabled, peekRef, stageRef]);

  const peekStyle: CSSProperties | undefined = peek
    ? {
        transform: `translate3d(${peek.direction > 0 ? "100%" : "-100%"},0,0)`,
      }
    : undefined;

  return {
    swiping,
    peek,
    peekStyle,
    stageClassName: [
      "ii1-phone-pager-stage",
      swiping ? "is-swiping" : "",
    ]
      .filter(Boolean)
      .join(" "),
  };
}
