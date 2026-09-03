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
import { setPhonePagerDisplayTab, usePhonePagerUi } from "@/lib/nav/phone-pager-ui";

const MAX_CACHED = II1_PHONE_PAGER_TABS.length;

function readIsPhone(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(max-width: 820px)").matches;
}

/**
 * Line-shaped keep-alive for the five phone tab roots.
 *
 * Instagram / Pinterest / X: bottom tabs are tap destinations. They keep
 * visited rooms mounted. They do not walk the URL to prefetch.
 *
 * - Tap flips chrome immediately; a cached panel paints before the route.
 * - Visited tabs stay mounted (hidden) and freeze on leave.
 * - Warm is prefetch only. Never walk tab URLs in the background.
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

    const order = orderRef.current.filter((id) => id !== routeTabId);
    order.push(routeTabId);
    while (order.length > MAX_CACHED) {
      const drop = order.shift();
      if (drop && drop !== routeTabId && drop !== displayTabRef.current) {
        cacheRef.current.delete(drop);
        frozenRef.current.delete(drop);
      }
    }
    orderRef.current = order;

    displayTabRef.current = routeTabId;
    setDisplayTabId(routeTabId);
    setPhonePagerDisplayTab(routeTabId as Ii1PhonePagerTabId);
    bump((n) => n + 1);
  }, [routeTabId, children, isPhone, pathname]);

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
  if (!orderRef.current.includes(routeTabId)) orderRef.current.push(routeTabId);

  const shown = displayTabId && cacheRef.current.has(displayTabId) ? displayTabId : routeTabId;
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
