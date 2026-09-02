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
  setPhonePagerDisplayTab,
  setPhonePagerWarming,
  takePhonePagerUserTarget,
} from "@/lib/nav/phone-pager-ui";

const MAX_CACHED = II1_PHONE_PAGER_TABS.length;

function readIsPhone(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(max-width: 820px)").matches;
}

/**
 * Instagram-style keep-alive for the five phone pager roots.
 *
 * - Visited tabs stay mounted (hidden) and freeze on leave so soft-nav RSC
 *   payloads never remount them.
 * - Display tab swaps only when the target panel is already cached (0s chrome).
 *   Until then the previous panel stays on screen (no Loading flash).
 * - After first paint, background-warms the other roots into the cache so the
 *   first tap on each tab is also instant.
 */
export function Ii1PhoneTabKeepAlive({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const routeTabId = phonePagerTabIdFromPath(pathname);
  const cacheRef = useRef<Map<string, ReactNode>>(new Map());
  const frozenRef = useRef<Set<string>>(new Set());
  const orderRef = useRef<string[]>([]);
  const activeRouteRef = useRef<string | null>(null);
  const displayTabRef = useRef<string | null>(null);
  const warmingRef = useRef(false);
  const warmDoneRef = useRef(false);
  const homeHrefRef = useRef("/explore");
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

    // Instant swap when target is already warm; otherwise keep prior panel up.
    const canShow =
      cacheRef.current.has(routeTabId) &&
      (frozenRef.current.has(routeTabId) ||
        displayTabRef.current == null ||
        displayTabRef.current === routeTabId ||
        warmingRef.current);

    if (!warmingRef.current) {
      if (canShow || !displayTabRef.current) {
        displayTabRef.current = routeTabId;
        setDisplayTabId(routeTabId);
        setPhonePagerDisplayTab(routeTabId as Ii1PhonePagerTabId);
      } else if (cacheRef.current.has(routeTabId)) {
        // First paint of this tab just landed: flip now (content ready, not a spinner shell).
        displayTabRef.current = routeTabId;
        setDisplayTabId(routeTabId);
        setPhonePagerDisplayTab(routeTabId as Ii1PhonePagerTabId);
      }
    }

    bump((n) => n + 1);
  }, [routeTabId, children, isPhone, pathname]);

  // When deferred, flip as soon as the route panel is cached.
  useLayoutEffect(() => {
    if (!isPhone || !routeTabId || warmingRef.current) return;
    if (displayTabRef.current === routeTabId) return;
    if (!cacheRef.current.has(routeTabId)) return;
    displayTabRef.current = routeTabId;
    setDisplayTabId(routeTabId);
    setPhonePagerDisplayTab(routeTabId as Ii1PhonePagerTabId);
    bump((n) => n + 1);
  }, [isPhone, routeTabId, children]);

  // Background warm: quietly visit every pager root once, freeze, restore.
  useEffect(() => {
    if (!isPhone || !routeTabId || warmDoneRef.current) return;
    let cancelled = false;
    const startHref =
      II1_PHONE_PAGER_TABS.find((t) => t.id === routeTabId)?.href ?? (pathname || "/explore");
    homeHrefRef.current = startHref;

    const waitForTab = (id: string, ms: number) =>
      new Promise<boolean>((resolve) => {
        const t0 = Date.now();
        const tick = () => {
          if (cancelled) {
            resolve(false);
            return;
          }
          if (cacheRef.current.has(id)) {
            resolve(true);
            return;
          }
          if (Date.now() - t0 > ms) {
            resolve(false);
            return;
          }
          window.setTimeout(tick, 50);
        };
        tick();
      });

    const warm = async () => {
      await new Promise((r) => window.setTimeout(r, 600));
      if (cancelled || warmDoneRef.current) return;
      warmingRef.current = true;
      setPhonePagerWarming(true);
      const targets = II1_PHONE_PAGER_TABS.filter((t) => !cacheRef.current.has(t.id));
      for (const tab of targets) {
        if (cancelled) break;
        const userHref = takePhonePagerUserTarget();
        if (userHref) {
          homeHrefRef.current = userHref;
          break;
        }
        try {
          router.replace(tab.href);
        } catch {
          break;
        }
        const ok = await waitForTab(tab.id, 12_000);
        if (ok) frozenRef.current.add(tab.id);
      }
      const steered = takePhonePagerUserTarget();
      if (steered) homeHrefRef.current = steered;
      if (!cancelled) {
        try {
          router.replace(homeHrefRef.current);
        } catch {
          /* ignore */
        }
        await waitForTab(
          phonePagerTabIdFromPath(homeHrefRef.current) ?? routeTabId,
          8_000,
        );
      }
      warmingRef.current = false;
      setPhonePagerWarming(false);
      warmDoneRef.current = true;
      const restoreId = phonePagerTabIdFromPath(homeHrefRef.current) ?? routeTabId;
      displayTabRef.current = restoreId;
      setDisplayTabId(restoreId);
      setPhonePagerDisplayTab(restoreId as Ii1PhonePagerTabId);
      bump((n) => n + 1);
    };

    void warm();
    return () => {
      cancelled = true;
      warmingRef.current = false;
      setPhonePagerWarming(false);
    };
    // Warm once per phone session after first rooted tab.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPhone, Boolean(routeTabId)]);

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
      data-warming={warmingRef.current ? "1" : "0"}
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
