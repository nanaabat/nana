"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  II1_PHONE_PAGER_TABS,
  phonePagerRootId,
  phonePagerTabIdFromPath,
  type Ii1PhonePagerTabId,
} from "@/lib/nav/phone-tabs";
import {
  getPhonePagerUiSnapshot,
  notePhonePagerTabCached,
  setPhonePagerDisplayTab,
  usePhonePagerUi,
} from "@/lib/nav/phone-pager-ui";

const MAX_CACHED = II1_PHONE_PAGER_TABS.length;

function readIsPhone(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(max-width: 820px)").matches;
}

/**
 * Line-shaped keep-alive for the five phone tab roots.
 *
 * Like Ii1LineSurface: visited rooms stay mounted; the dock paints the room
 * immediately. Bottom tabs use replaceState when a room is already cached
 * (see switchPhonePagerTab). They do not walk URLs to prefetch.
 */
export function Ii1PhoneTabKeepAlive({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const routeTabId = phonePagerTabIdFromPath(pathname);
  const pagerUi = usePhonePagerUi();
  const askedTabId = pagerUi.displayTabId;
  const cacheRef = useRef<Map<string, ReactNode>>(new Map());
  const frozenRef = useRef<Set<string>>(new Set());
  const orderRef = useRef<string[]>([]);
  const activeRouteRef = useRef<string | null>(null);
  const displayTabRef = useRef<string | null>(null);
  const [isPhone, setIsPhone] = useState(readIsPhone);
  const [displayTabId, setDisplayTabId] = useState<string | null>(routeTabId);
  const [, bump] = useState(0);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 820px)");
    const sync = () => setIsPhone(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!isPhone) return;
    for (const tab of II1_PHONE_PAGER_TABS) {
      try {
        router.prefetch(tab.href);
      } catch {
        /* ignore */
      }
    }
  }, [isPhone, router]);

  useLayoutEffect(() => {
    if (!routeTabId || !isPhone) return;

    const prevRoute = activeRouteRef.current;
    if (prevRoute && prevRoute !== routeTabId && cacheRef.current.has(prevRoute)) {
      frozenRef.current.add(prevRoute);
    }
    activeRouteRef.current = routeTabId;

    if (!frozenRef.current.has(routeTabId)) {
      cacheRef.current.set(routeTabId, children);
    }
    notePhonePagerTabCached(routeTabId as Ii1PhonePagerTabId, true);

    const order = orderRef.current.filter((id) => id !== routeTabId);
    order.push(routeTabId);
    while (order.length > MAX_CACHED) {
      const drop = order.shift();
      if (drop && drop !== routeTabId && drop !== displayTabRef.current) {
        cacheRef.current.delete(drop);
        frozenRef.current.delete(drop);
        notePhonePagerTabCached(drop as Ii1PhonePagerTabId, false);
      }
    }
    orderRef.current = order;
    bump((n) => n + 1);
  }, [routeTabId, children, isPhone, pathname]);

  // Follow the real route only when the path changes. Never let a children
  // identity churn wipe an in-flight Line-style tab paint (askedTabId).
  useLayoutEffect(() => {
    if (!routeTabId || !isPhone) return;
    displayTabRef.current = routeTabId;
    setDisplayTabId(routeTabId);
    setPhonePagerDisplayTab(routeTabId as Ii1PhonePagerTabId);
  }, [routeTabId, isPhone]);

  useLayoutEffect(() => {
    if (!isPhone || !askedTabId) return;
    if (!cacheRef.current.has(askedTabId)) return;
    if (displayTabRef.current === askedTabId) return;
    displayTabRef.current = askedTabId;
    setDisplayTabId(askedTabId);
    bump((n) => n + 1);
  }, [askedTabId, isPhone]);

  if (!isPhone || !routeTabId) {
    return <>{children}</>;
  }

  const prevRoute = activeRouteRef.current;
  if (prevRoute && prevRoute !== routeTabId && cacheRef.current.has(prevRoute)) {
    frozenRef.current.add(prevRoute);
  }
  if (!frozenRef.current.has(routeTabId)) {
    cacheRef.current.set(routeTabId, children);
  }
  notePhonePagerTabCached(routeTabId as Ii1PhonePagerTabId, true);
  if (!orderRef.current.includes(routeTabId)) orderRef.current.push(routeTabId);

  const asked = getPhonePagerUiSnapshot().displayTabId;
  const preferAsked =
    asked && asked !== routeTabId && cacheRef.current.has(asked) ? asked : null;
  const shown =
    (displayTabId && cacheRef.current.has(displayTabId) ? displayTabId : null) ||
    preferAsked ||
    routeTabId;
  if (!cacheRef.current.has(shown) && routeTabId) {
    cacheRef.current.set(routeTabId, children);
  }

  return (
    <div
      className="ii1-phone-keepalive"
      data-active-tab={shown}
      data-route-tab={routeTabId}
    >
      {[...cacheRef.current.entries()].map(([id, node]) => {
        const active = id === shown;
        return (
          <div
            key={id}
            className={`ii1-phone-keepalive__panel${active ? " is-active" : " is-hidden"}`}
            aria-hidden={!active}
            data-tab={id}
          >
            {node}
          </div>
        );
      })}
    </div>
  );
}

export function isIi1PhonePagerRootPath(pathname: string | null | undefined): boolean {
  return phonePagerRootId(pathname) != null;
}

export function shouldSoftNavIi1PhonePager(
  fromPath: string | null | undefined,
  toHref: string,
): boolean {
  const fromId = phonePagerRootId(fromPath ?? null);
  const toPath = toHref.split(/[?#]/)[0] || toHref;
  const toId = phonePagerRootId(toPath);
  return Boolean(fromId && toId && fromId !== toId);
}

export { phonePagerTabIdFromPath };
export type { Ii1PhonePagerTabId };
