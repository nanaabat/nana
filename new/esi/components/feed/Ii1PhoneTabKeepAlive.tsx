"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import {
  Ii1PhoneChroniclePanel,
  Ii1PhoneCreateStackPanel,
  Ii1PhoneHomePanel,
  Ii1PhoneLinePanel,
  Ii1PhoneProfilePanel,
  Ii1PhoneSearchPanel,
} from "@/components/feed/Ii1PhoneTabPanels";
import {
  prefetchExploreTabData,
  scheduleExploreTabIdle,
} from "@/lib/ii1/explore-tab-data";
import {
  II1_PHONE_PAGER_TABS,
  isPhonePagerShellPath,
  phonePagerRootId,
  phonePagerTabIdFromLocation,
  phonePagerTabIdFromPath,
  type Ii1PhonePagerTabId,
} from "@/lib/nav/phone-tabs";
import {
  notePhonePagerTabCached,
  replacePhonePagerTabUrl,
  setPhonePagerDisplayTab,
  syncPhoneStackFromLocation,
  usePhonePagerUi,
} from "@/lib/nav/phone-pager-ui";

const MAX_CACHED = II1_PHONE_PAGER_TABS.length;

const ALL_VISITED: Record<Ii1PhonePagerTabId, boolean> = {
  home: true,
  profile: true,
  messages: true,
  search: true,
  explore: true,
};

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
 * Instagram / Snapchat / TikTok tab rooms: one shell, five mounted rooms.
 * Dock stays on the shell. Rooms warm on idle so a tap shows that room's content.
 */
export function Ii1PhoneTabKeepAlive({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const onPagerShell = isPhonePagerShellPath(pathname);
  const routeTabId = phonePagerTabIdFromPath(pathname);
  const pagerUi = usePhonePagerUi();
  const askedTabId = pagerUi.displayTabId;
  const stackId = pagerUi.stackId;
  const rscCacheRef = useRef<Map<string, ReactNode>>(new Map());
  const frozenRef = useRef<Set<string>>(new Set());
  const orderRef = useRef<string[]>([]);
  const activeRouteRef = useRef<string | null>(null);
  const [visited, setVisited] = useState<Partial<Record<Ii1PhonePagerTabId, boolean>>>({});
  const [, bump] = useState(0);

  const locationTabId = routeTabId;

  useLayoutEffect(() => {
    if (!onPagerShell) return;
    syncPhoneStackFromLocation();
    const onPop = () => syncPhoneStackFromLocation();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [onPagerShell, pathname]);

  useLayoutEffect(() => {
    if (!onPagerShell) return;
    const fromUrl = phonePagerTabIdFromLocation(pathname, readLocationSearch());
    if (!fromUrl) return;
    setPhonePagerDisplayTab(fromUrl);
    setVisited((prev) => (prev[fromUrl] ? prev : { ...prev, [fromUrl]: true }));
    notePhonePagerTabCached(fromUrl, true);
    if (phonePagerRootId(pathname) && pathname !== "/explore") {
      // Keep surface/handle/line/… so username → Line Profile survives shell rewrite.
      replacePhonePagerTabUrl(fromUrl, { keepLineParams: true });
    }
  }, [pathname, onPagerShell]);

  useLayoutEffect(() => {
    if (!onPagerShell || !routeTabId) return;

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
  }, [routeTabId, children, pathname, onPagerShell]);

  useLayoutEffect(() => {
    if (!onPagerShell || !askedTabId) return;
    setVisited((prev) => {
      if (prev[askedTabId]) return prev;
      notePhonePagerTabCached(askedTabId, true);
      return { ...prev, [askedTabId]: true };
    });
  }, [askedTabId, onPagerShell]);

  // After first paint, mount the other four rooms and share their fetches (IG tab VCs).
  useEffect(() => {
    if (!onPagerShell) return;
    return scheduleExploreTabIdle(() => {
      prefetchExploreTabData();
      setVisited(() => ({ ...ALL_VISITED }));
      for (const tab of II1_PHONE_PAGER_TABS) {
        notePhonePagerTabCached(tab.id, true);
      }
    });
  }, [onPagerShell]);

  if (!onPagerShell) {
    return <>{children}</>;
  }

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
      className={`ii1-phone-keepalive${stackId ? ` is-stack-${stackId}` : ""}`}
      data-active-tab={shown}
      data-route-tab={routeTabId ?? ""}
      data-stack={stackId ?? ""}
    >
      {II1_PHONE_PAGER_TABS.map((tab) => {
        const id = tab.id;
        const active = id === shown && !stackId;
        const hasRsc = rscCacheRef.current.has(id);
        const isVisited = Boolean(visited[id]) || hasRsc || id === routeTabId;
        if (!isVisited && !active && id !== shown) return null;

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
            inert={!active || undefined}
            data-tab={id}
          >
            {body}
          </div>
        );
      })}
      {stackId === "create" ? (
        <div
          className="ii1-phone-keepalive__stack ii1-phone-keepalive__stack--create is-active"
          data-stack="create"
        >
          <Ii1PhoneCreateStackPanel />
        </div>
      ) : null}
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
