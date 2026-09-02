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
  II1_PHONE_PAGER_TABS,
  phonePagerRootId,
  phonePagerTabIdFromPath,
  type Ii1PhonePagerTabId,
} from "@/lib/nav/phone-tabs";

const MAX_CACHED = II1_PHONE_PAGER_TABS.length;

/**
 * Instagram-style keep-alive for the five phone pager roots.
 * Visited tabs stay mounted (hidden) so switching back is instant.
 * Nested routes (settings) stay associated with their parent tab.
 *
 * When leaving a tab, freeze its panel. Re-entry keeps the frozen tree and
 * ignores the next RSC children payload. That matters for Chronicle
 * (`force-dynamic` discover): without freeze, soft-nav still remounts and
 * feels like a full reload.
 */
export function Ii1PhoneTabKeepAlive({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const tabId = phonePagerTabIdFromPath(pathname);
  const cacheRef = useRef<Map<string, ReactNode>>(new Map());
  const frozenRef = useRef<Set<string>>(new Set());
  const orderRef = useRef<string[]>([]);
  const activeTabRef = useRef<string | null>(null);
  const [isPhone, setIsPhone] = useState(false);
  const [, bump] = useState(0);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 820px)");
    const sync = () => setIsPhone(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useLayoutEffect(() => {
    if (!tabId || !isPhone) return;

    const prevTab = activeTabRef.current;
    if (prevTab && prevTab !== tabId && cacheRef.current.has(prevTab)) {
      frozenRef.current.add(prevTab);
    }
    activeTabRef.current = tabId;

    if (!frozenRef.current.has(tabId)) {
      cacheRef.current.set(tabId, children);
    }

    const order = orderRef.current.filter((id) => id !== tabId);
    order.push(tabId);
    while (order.length > MAX_CACHED) {
      const drop = order.shift();
      if (drop && drop !== tabId) {
        cacheRef.current.delete(drop);
        frozenRef.current.delete(drop);
      }
    }
    orderRef.current = order;
    bump((n) => n + 1);
  }, [tabId, children, isPhone, pathname]);

  if (!isPhone || !tabId) {
    return <>{children}</>;
  }

  // Mirror layout effect for the first paint before effects run.
  const prevTab = activeTabRef.current;
  if (prevTab && prevTab !== tabId && cacheRef.current.has(prevTab)) {
    frozenRef.current.add(prevTab);
  }
  if (!frozenRef.current.has(tabId)) {
    cacheRef.current.set(tabId, children);
  }
  if (!orderRef.current.includes(tabId)) orderRef.current.push(tabId);

  return (
    <div className="ii1-phone-keepalive" data-active-tab={tabId}>
      {[...cacheRef.current.entries()].map(([id, node]) => {
        const active = id === tabId;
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
