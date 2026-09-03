"use client";

import {
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import {
  Ii1PhoneChroniclePanel,
  Ii1PhoneHomePanel,
  Ii1PhoneLinePanel,
  Ii1PhoneProfilePanel,
  Ii1PhoneSearchPanel,
} from "@/components/feed/Ii1PhoneTabPanels";
import {
  II1_PHONE_PAGER_TABS,
  phonePagerRootId,
  phonePagerTabIdFromLocation,
  phonePagerTabIdFromPath,
  type Ii1PhonePagerTabId,
} from "@/lib/nav/phone-tabs";
import {
  notePhonePagerTabCached,
  replacePhonePagerTabUrl,
  setPhonePagerDisplayTab,
  usePhonePagerUi,
} from "@/lib/nav/phone-pager-ui";

const MAX_CACHED = II1_PHONE_PAGER_TABS.length;

function readLocationSearch(): string {
  if (typeof window === "undefined") return "";
  return window.location.search || "";
}

function ClientPanel({ id }: { id: Ii1PhonePagerTabId }) {
  switch (id) {
    case "home":
      return <Ii1PhoneHomePanel />;
    case "profile":
      return <Ii1PhoneProfilePanel />;
    case "messages":
      return <Ii1PhoneLinePanel />;
    case "search":
      return <Ii1PhoneSearchPanel />;
    case "explore":
      return <Ii1PhoneChroniclePanel />;
    default:
      return null;
  }
}

/**
 * Line-shaped keep-alive for the five Explore tab roots (phone + desktop).
 *
 * Like Ii1LineSurface: visited rooms stay mounted; dock/rail taps only flip
 * visibility + `?tab=` (no Next router, no `/explore/name` path hops).
 */
export function Ii1PhoneTabKeepAlive({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const routeTabId = phonePagerTabIdFromPath(pathname);
  const pagerUi = usePhonePagerUi();
  const askedTabId = pagerUi.displayTabId;
  const rscCacheRef = useRef<Map<string, ReactNode>>(new Map());
  const frozenRef = useRef<Set<string>>(new Set());
  const orderRef = useRef<string[]>([]);
  const activeRouteRef = useRef<string | null>(null);
  const [visited, setVisited] = useState<Partial<Record<Ii1PhonePagerTabId, boolean>>>({});
  const [, bump] = useState(0);

  const locationTabId = routeTabId;

  // Seed display from the URL on first paint (path or ?tab=).
  useLayoutEffect(() => {
    const fromUrl = phonePagerTabIdFromLocation(pathname, readLocationSearch());
    if (!fromUrl) return;
    setPhonePagerDisplayTab(fromUrl);
    setVisited((prev) => (prev[fromUrl] ? prev : { ...prev, [fromUrl]: true }));
    notePhonePagerTabCached(fromUrl, true);
    // Normalize deep paths to Line-style shell URL once.
    if (phonePagerRootId(pathname) && pathname !== "/explore") {
      replacePhonePagerTabUrl(fromUrl);
    }
  }, [pathname]);

  // Cache RSC children for the real Next route (landing tab).
  useLayoutEffect(() => {
    if (!routeTabId) return;

    const prevRoute = activeRouteRef.current;
    if (prevRoute && prevRoute !== routeTabId && rscCacheRef.current.has(prevRoute)) {
      frozenRef.current.add(prevRoute);
    }
    activeRouteRef.current = routeTabId;

    if (!frozenRef.current.has(routeTabId)) {
      rscCacheRef.current.set(routeTabId, children);
    }
    notePhonePagerTabCached(routeTabId, true);
    setVisited((prev) => (prev[routeTabId] ? prev : { ...prev, [routeTabId]: true }));

    const order = orderRef.current.filter((id) => id !== routeTabId);
    order.push(routeTabId);
    while (order.length > MAX_CACHED) {
      const drop = order.shift();
      if (drop && drop !== routeTabId) {
        rscCacheRef.current.delete(drop);
        frozenRef.current.delete(drop);
      }
    }
    orderRef.current = order;
    bump((n) => n + 1);
  }, [routeTabId, children, pathname]);

  // Line dock: first ask mounts that room; later asks only flip.
  useLayoutEffect(() => {
    if (!askedTabId) return;
    setVisited((prev) => {
      if (prev[askedTabId]) return prev;
      notePhonePagerTabCached(askedTabId, true);
      return { ...prev, [askedTabId]: true };
    });
  }, [askedTabId]);

  if (!routeTabId && !locationTabId && !askedTabId) {
    return <>{children}</>;
  }

  const shown: Ii1PhonePagerTabId =
    askedTabId ?? locationTabId ?? routeTabId ?? "home";

  if (routeTabId && !frozenRef.current.has(routeTabId)) {
    rscCacheRef.current.set(routeTabId, children);
  }

  return (
    <div
      className="ii1-phone-keepalive"
      data-active-tab={shown}
      data-route-tab={routeTabId ?? ""}
    >
      {II1_PHONE_PAGER_TABS.map((tab) => {
        const id = tab.id;
        const active = id === shown;
        const hasRsc = rscCacheRef.current.has(id);
        const isVisited = Boolean(visited[id]) || hasRsc || id === routeTabId;
        if (!isVisited && !active) return null;

        let body: ReactNode = null;
        if (hasRsc) {
          body = rscCacheRef.current.get(id);
        } else if (id === routeTabId) {
          body = children;
        } else {
          body = <ClientPanel id={id} />;
        }

        return (
          <div
            key={id}
            className={`ii1-phone-keepalive__panel${active ? " is-active" : " is-hidden"}`}
            aria-hidden={!active}
            data-tab={id}
          >
            {body}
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
