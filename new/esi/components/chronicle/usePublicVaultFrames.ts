"use client";

import { useEffect, useState, type RefObject } from "react";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import {
  prefetchPublicChronicle,
  readCachedPublicChronicle,
} from "@/lib/media/prefetch-project-chronicle";

/** Every public moment for a vault, from WarmCache first, then the network once. */
export function usePublicVaultFrames(
  projectId: string,
  enabled: boolean,
): PublicChronicleFrame[] | null {
  const [frames, setFrames] = useState<PublicChronicleFrame[] | null>(null);

  useEffect(() => {
    const id = projectId.trim();
    if (!enabled || !id) return;
    const cached = readCachedPublicChronicle(id);
    if (cached?.frames?.length) setFrames(cached.frames);
    let dead = false;
    void prefetchPublicChronicle(id).then((payload) => {
      if (!dead && payload?.frames) setFrames(payload.frames);
    });
    return () => {
      dead = true;
    };
  }, [projectId, enabled]);

  return frames;
}

/** near latches true once the element comes within margin; visible tracks it live. */
export function useInView(
  ref: RefObject<Element | null>,
  rootMargin = "320px 0px",
): { near: boolean; visible: boolean } {
  const [near, setNear] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setNear(true);
      setVisible(true);
      return;
    }
    const nearObserver = new IntersectionObserver(
      (records) => {
        if (records.some((r) => r.isIntersecting)) setNear(true);
      },
      { rootMargin },
    );
    const liveObserver = new IntersectionObserver((records) => {
      const last = records[records.length - 1];
      if (last) setVisible(last.isIntersecting);
    });
    nearObserver.observe(el);
    liveObserver.observe(el);
    return () => {
      nearObserver.disconnect();
      liveObserver.disconnect();
    };
  }, [ref, rootMargin]);

  return { near, visible };
}
