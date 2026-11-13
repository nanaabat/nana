"use client";

import { useCallback, useEffect, useRef } from "react";
import { LANDING_TRACK_SECTIONS } from "@/lib/analytics/landing-events";
import { useSiteDataAnalyticsEnabled } from "@/components/analytics/use-site-data-analytics";

type TrackInput = {
  event: string;
  section?: string;
  props?: Record<string, string | number | undefined>;
};

const SESSION_KEY = "esi_landing_sid";
const SCROLL_MILESTONES = [25, 50, 75, 100] as const;
const FLUSH_MS = 4000;
const MAX_QUEUE = 20;

function getSessionId(): string {
  if (typeof window === "undefined") return "ssr";
  let sid = sessionStorage.getItem(SESSION_KEY);
  if (!sid) {
    sid = crypto.randomUUID().replace(/-/g, "").slice(0, 24);
    sessionStorage.setItem(SESSION_KEY, sid);
  }
  return sid;
}

function landingPath(): string {
  if (typeof window === "undefined") return "/";
  return `${window.location.pathname}${window.location.hash}`;
}

function readUtm(): { utm_source?: string; utm_medium?: string; utm_campaign?: string } {
  if (typeof window === "undefined") return {};
  const params = new URLSearchParams(window.location.search);
  return {
    utm_source: params.get("utm_source") ?? undefined,
    utm_medium: params.get("utm_medium") ?? undefined,
    utm_campaign: params.get("utm_campaign") ?? undefined,
  };
}

function detectTheme(): "dark" | "light" {
  if (typeof document === "undefined") return "light";
  return document.documentElement.dataset.esiTheme === "dark" ? "dark" : "light";
}

function isLandingPage(): boolean {
  if (typeof window === "undefined") return false;
  const path = window.location.pathname;
  return path === "/" || path === "";
}

export function LandingAnalytics() {
  const queueRef = useRef<
    {
      event: string;
      session_id: string;
      section?: string;
      path?: string;
      props?: Record<string, unknown>;
      referrer?: string;
      utm_source?: string;
      utm_medium?: string;
      utm_campaign?: string;
      theme?: string;
      viewport_w?: number;
    }[]
  >([]);
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seenSectionsRef = useRef<Set<string>>(new Set());
  const scrollMarksRef = useRef<Set<number>>(new Set());
  const sectionEnteredAtRef = useRef<Map<string, number>>(new Map());
  const sessionStartedRef = useRef(false);
  const siteDataEnabled = useSiteDataAnalyticsEnabled();

  const flush = useCallback(async (useBeacon = false) => {
    const batch = queueRef.current.splice(0, MAX_QUEUE);
    if (batch.length === 0) return;

    const body = JSON.stringify({ events: batch });
    if (useBeacon && navigator.sendBeacon) {
      const blob = new Blob([body], { type: "application/json" });
      navigator.sendBeacon("/api/analytics/landing", blob);
      return;
    }

    try {
      await fetch("/api/analytics/landing", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: useBeacon,
      });
    } catch {
      queueRef.current.unshift(...batch);
    }
  }, []);

  const scheduleFlush = useCallback(() => {
    if (flushTimerRef.current) return;
    flushTimerRef.current = setTimeout(() => {
      flushTimerRef.current = null;
      void flush();
    }, FLUSH_MS);
  }, [flush]);

  const track = useCallback(
    (input: TrackInput) => {
      if (!isLandingPage()) return;
      const utm = readUtm();
      queueRef.current.push({
        event: input.event,
        session_id: getSessionId(),
        section: input.section,
        path: landingPath(),
        props: Object.fromEntries(
          Object.entries(input.props ?? {}).filter(([, v]) => v !== undefined)
        ),
        referrer: document.referrer || undefined,
        theme: detectTheme(),
        viewport_w: window.innerWidth,
        ...utm,
      });
      if (queueRef.current.length >= MAX_QUEUE) {
        void flush();
        return;
      }
      scheduleFlush();
    },
    [flush, scheduleFlush]
  );

  useEffect(() => {
    if (!siteDataEnabled) return;
    if (!isLandingPage()) return;

    if (!sessionStartedRef.current) {
      sessionStartedRef.current = true;
      track({ event: "session.start" });
      track({ event: "page.view", section: "hero" });
      track({ event: "theme.detected", props: { variant: detectTheme() } });
    }

    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      if (max <= 0) return;
      const pct = Math.min(100, Math.round((window.scrollY / max) * 100));
      for (const milestone of SCROLL_MILESTONES) {
        if (pct >= milestone && !scrollMarksRef.current.has(milestone)) {
          scrollMarksRef.current.add(milestone);
          track({ event: "scroll.depth", props: { depth: milestone } });
        }
      }
    };

    const observers: IntersectionObserver[] = [];

    for (const { id, selector } of LANDING_TRACK_SECTIONS) {
      const el = document.querySelector(selector);
      if (!el) continue;

      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting || entry.intersectionRatio < 0.35) continue;
            if (seenSectionsRef.current.has(id)) continue;
            seenSectionsRef.current.add(id);
            sectionEnteredAtRef.current.set(id, Date.now());
            track({ event: "section.view", section: id });

            if (id.startsWith("story-") && id !== "story-flow") {
              track({
                event: "chapter.enter",
                section: id,
                props: { chapter: id.replace("story-", "") },
              });
            }
          }
        },
        { threshold: [0.35, 0.55] }
      );
      observer.observe(el);
      observers.push(observer);
    }

    const onClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>(
        "[data-landing-track], a, button"
      );
      if (!target) return;

      const explicit = target.getAttribute("data-landing-track");
      if (explicit) {
        track({
          event: target.tagName === "A" ? "nav.click" : "cta.click",
          props: {
            label: explicit,
            href: target.getAttribute("href") ?? undefined,
          },
        });
        return;
      }

      if (target.tagName === "A") {
        const href = target.getAttribute("href") ?? "";
        const label =
          target.getAttribute("aria-label") ||
          target.textContent?.trim().slice(0, 64) ||
          href;
        const outbound = href.startsWith("http") && !href.includes(window.location.host);
        track({
          event: outbound ? "outbound.click" : "nav.click",
          props: { label, href: href.slice(0, 256), target: outbound ? "external" : "internal" },
        });
      }
    };

    const onSectionDwell = () => {
      const now = Date.now();
      for (const [section, enteredAt] of sectionEnteredAtRef.current.entries()) {
        const dwell = now - enteredAt;
        if (dwell < 8000) continue;
        sectionEnteredAtRef.current.delete(section);
        track({ event: "section.dwell", section, props: { dwell_ms: dwell } });
      }
    };

    const dwellTimer = window.setInterval(onSectionDwell, 10_000);

    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("click", onClick, true);
    onScroll();

    const onLeave = () => {
      track({ event: "session.end" });
      void flush(true);
    };
    window.addEventListener("pagehide", onLeave);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") onLeave();
    });

    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("pagehide", onLeave);
      window.clearInterval(dwellTimer);
      observers.forEach((o) => o.disconnect());
      if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
    };
  }, [siteDataEnabled, track]);

  return null;
}
