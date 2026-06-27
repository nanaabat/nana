"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FashionCollabStage } from "@/components/landing-aba/fashion-collab/FashionCollabStage";
import { isStoryChapterHash, useStoryChapterHash } from "@/lib/landing/use-story-chapter-hash";

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

/** Scroll bias: end of film track — merged timelines + chapters intro. */
const CHAPTER_ENTRY_BIAS = 1;

/**
 * Fashion film — sketch → desktop; then James's laptop joins from the left.
 */
export function LandingFilm() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);

  const updateProgress = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const scrollable = track.offsetHeight - window.innerHeight;
    if (scrollable <= 8) {
      setProgress(1);
      return;
    }
    let p = clamp01(-rect.top / scrollable);
    if (isStoryChapterHash(window.location.hash)) {
      p = 1;
    }
    setProgress(p);
  }, []);

  const scrollToChapterEntry = useCallback(() => {
    const track = trackRef.current;
    if (!track || !isStoryChapterHash(window.location.hash)) return;
    const scrollable = Math.max(0, track.offsetHeight - window.innerHeight);
    const y = window.scrollY + track.getBoundingClientRect().top + scrollable * CHAPTER_ENTRY_BIAS;
    window.scrollTo({ top: y, behavior: "auto" });
    requestAnimationFrame(updateProgress);
  }, [updateProgress]);

  useEffect(() => {
    setReady(true);
    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
    };
  }, [updateProgress]);

  useEffect(() => {
    if (!ready) return;
    const run = () => {
      scrollToChapterEntry();
      updateProgress();
    };
    run();
    window.addEventListener("hashchange", run);
    const t = window.setTimeout(run, 120);
    const t2 = window.setTimeout(run, 480);
    return () => {
      window.removeEventListener("hashchange", run);
      window.clearTimeout(t);
      window.clearTimeout(t2);
    };
  }, [ready, scrollToChapterEntry, updateProgress]);

  const chapterHash = useStoryChapterHash();

  const effectiveProgress = ready ? (chapterHash ? 1 : progress) : 0;

  return (
    <section className="esi-landing__film esi-landing__film--fashion" aria-labelledby="film-title">
      <div ref={trackRef} className="esi-landing__film-track esi-landing__film-track--fashion" id="story-flow">
        <div className="esi-landing__film-sticky">
          <h2 id="film-title" className="sr-only">
            You sketch the dresses. James sketches the shoes. ESI merges two timelines into one collection.
          </h2>
          <FashionCollabStage progress={effectiveProgress} />
        </div>
      </div>
    </section>
  );
}

