"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChapterCadMedia } from "@/components/landing-aba/ChapterCadMedia";
import {
  ChapterBranchScene,
  chapterSceneProgress,
} from "@/components/landing-aba/ChapterBranchScenes";
import { ChapterLaptopStage } from "@/components/landing-aba/ChapterLaptopStage";
import { ChapterNarrative } from "@/components/landing-aba/ChapterNarrative";
import { ChapterStoryRail } from "@/components/landing-aba/ChapterStoryRail";
import { LandingAppleLead } from "@/components/landing-aba/LandingAppleLead";
import { LANDING_CHAPTERS, LANDING_CHAPTERS_INTRO, type ChapterStory } from "@/lib/copy/chapters";
import { clearLandingFreshLoad, isLandingFreshLoad } from "@/lib/landing/landing-home-scroll";
import { useEsiTheme } from "@/lib/theme/use-esi-theme";

const SCROLL_VH_PER_STORY = 100;

/** True once the sticky chapter track has entered the viewport. */
function isStoriesTrackEngaged(track: HTMLElement): boolean {
  const rect = track.getBoundingClientRect();
  return rect.top < window.innerHeight * 0.85 && rect.bottom > window.innerHeight * 0.15;
}

function scrollToChapterPanel(i: number) {
  const chapter = LANDING_CHAPTERS[i];
  if (!chapter) return;
  const id = `story-${chapter.id}`;
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  window.history.replaceState(null, "", `#${id}`);
}

function chapterScrollTop(track: HTMLElement, chapterIndex: number, beatFrac = 0.12) {
  const rect = track.getBoundingClientRect();
  const scrollable = track.offsetHeight - window.innerHeight;
  if (scrollable <= 0) return window.scrollY + rect.top;
  const progress = Math.min(1, (chapterIndex + beatFrac) / LANDING_CHAPTERS.length);
  return window.scrollY + rect.top + progress * scrollable;
}

function makeChapterScreenRenderer(preferMedia: boolean) {
  return (id: ChapterStory["id"], active: boolean, beat: number) => {
    const progress = active ? chapterSceneProgress(beat) : 0;

    return (
      <div className={`esi-stories__chapter-stage ${active ? "is-active" : ""}`}>
        {preferMedia ? (
          <ChapterCadMedia chapterId={id} active={active} />
        ) : (
          <ChapterBranchScene chapterId={id} drawProgress={progress} />
        )}
      </div>
    );
  };
}

function StoryPanelStacked({ story, chapterIndex }: { story: ChapterStory; chapterIndex: number }) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const [beat, setBeat] = useState(0);
  const theme = useEsiTheme();
  const renderScreen = makeChapterScreenRenderer(theme === "dark");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(true);
      setBeat(1);
      return;
    }
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          setBeat(1);
        }
      },
      { threshold: 0.35, rootMargin: "-6% 0px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <article
      ref={ref}
      id={`story-${story.id}`}
      className={`esi-landing__stories-panel esi-landing__stories-panel--neo ${visible ? "is-visible" : ""}`}
      aria-labelledby={`story-heading-${story.id}`}
    >
      <ChapterNarrative story={story} active={visible} beat={beat} />
      <div className="esi-landing__stories-chapter-visual">
        <div className="esi-landing__stories-chapter-visual-inner">
          <ChapterLaptopStage
            activeIndex={chapterIndex}
            beat={visible ? beat : 0}
            renderScreen={renderScreen}
          />
        </div>
      </div>
    </article>
  );
}

function StoriesStackStage() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const panels = LANDING_CHAPTERS.map((s) => document.getElementById(`story-${s.id}`)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (!panels.length) return;

    const obs = new IntersectionObserver(
      (entries) => {
        let best: { idx: number; ratio: number } | null = null;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const idx = LANDING_CHAPTERS.findIndex((s) => `story-${s.id}` === entry.target.id);
          if (idx < 0) continue;
          const ratio = entry.intersectionRatio;
          if (!best || ratio > best.ratio) best = { idx, ratio };
        }
        if (best && best.ratio >= 0.25 && window.scrollY > window.innerHeight * 0.35) {
          setActive(best.idx);
          const chapter = LANDING_CHAPTERS[best.idx];
          if (chapter && window.location.hash !== `#story-${chapter.id}`) {
            window.history.replaceState(null, "", `#story-${chapter.id}`);
          }
        }
      },
      { threshold: [0.25, 0.4, 0.55, 0.7], rootMargin: "-18% 0px -35% 0px" },
    );

    panels.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  const scrollToChapter = useCallback((i: number) => {
    scrollToChapterPanel(i);
    setActive(i);
  }, []);

  return (
    <>
      <div className="esi-landing__stories-mobile-rail">
        <ChapterStoryRail active={active} onSelect={scrollToChapter} />
      </div>
      <div className="esi-landing__stories-stack">
        {LANDING_CHAPTERS.map((story, i) => (
          <StoryPanelStacked key={story.id} story={story} chapterIndex={i} />
        ))}
      </div>
    </>
  );
}

function StoriesScrollStage() {
  const theme = useEsiTheme();
  const isDark = theme === "dark";
  const renderScreen = makeChapterScreenRenderer(isDark);
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [beat, setBeat] = useState(0);
  const [flopDir, setFlopDir] = useState(1);
  const [useSticky, setUseSticky] = useState(false);
  const prevActive = useRef(0);

  const updateIndex = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    if (!isStoriesTrackEngaged(track)) return;
    const scrollable = rect.height - window.innerHeight;
    if (scrollable <= 0) return;
    const p = Math.min(1, Math.max(0, -rect.top / scrollable));
    const raw = p * LANDING_CHAPTERS.length;
    const idx = Math.min(LANDING_CHAPTERS.length - 1, Math.floor(raw));
    const frac = Math.min(1, Math.max(0, raw - idx));
    if (idx !== prevActive.current) {
      setFlopDir(idx > prevActive.current ? 1 : -1);
      prevActive.current = idx;
    }
    setActive(idx);
    setBeat(frac);
    const chapter = LANDING_CHAPTERS[idx];
    if (chapter && window.location.hash !== `#story-${chapter.id}`) {
      window.history.replaceState(null, "", `#story-${chapter.id}`);
    }
  }, []);

  const scrollToBeat = useCallback(
    (i: number) => {
      const track = trackRef.current;
      if (!track) return;
      const next = Math.max(0, Math.min(LANDING_CHAPTERS.length - 1, i));
      setFlopDir(next > active ? 1 : -1);
      setActive(next);
      setBeat(0);
      prevActive.current = next;
      const top = chapterScrollTop(track, next);
      window.scrollTo({ top, behavior: "smooth" });
      const chapter = LANDING_CHAPTERS[next];
      if (chapter) {
        window.history.replaceState(null, "", `#story-${chapter.id}`);
      }
    },
    [active],
  );

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 900px)");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setUseSticky(mq.matches && !motion.matches);
    apply();
    mq.addEventListener("change", apply);
    motion.addEventListener("change", apply);
    return () => {
      mq.removeEventListener("change", apply);
      motion.removeEventListener("change", apply);
    };
  }, []);

  useEffect(() => {
    if (!useSticky) return;
    updateIndex();
    window.addEventListener("scroll", updateIndex, { passive: true });
    window.addEventListener("resize", updateIndex, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateIndex);
      window.removeEventListener("resize", updateIndex);
    };
  }, [useSticky, updateIndex]);

  useEffect(() => {
    const goToChapterHash = (hash: string) => {
      if (!hash.startsWith("story-")) return;
      const idx = LANDING_CHAPTERS.findIndex((s) => `story-${s.id}` === hash);
      if (idx < 0) return;
      if (useSticky) {
        scrollToBeat(idx);
      } else {
        scrollToChapterPanel(idx);
      }
    };

    const applyHash = () => goToChapterHash(window.location.hash.replace(/^#/, ""));

    const skipMountScroll = isLandingFreshLoad();
    if (skipMountScroll) {
      clearLandingFreshLoad();
    } else {
      applyHash();
    }

    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, [useSticky, scrollToBeat]);

  useEffect(() => {
    if (!useSticky) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      e.preventDefault();
      scrollToBeat(active + (e.key === "ArrowRight" ? 1 : -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [useSticky, active, scrollToBeat]);

  if (!useSticky) {
    return <StoriesStackStage />;
  }

  return (
    <div
      ref={trackRef}
      className="esi-landing__stories-track"
      style={{ height: `${LANDING_CHAPTERS.length * SCROLL_VH_PER_STORY}vh` }}
    >
      <div className="esi-landing__stories-sticky">
        <div className="esi-landing__stories-unified">
          {isDark ? (
            <div className="esi-landing__stories-tm-column">
              <div className="esi-landing__stories-copy-above">
                <div className="esi-landing__stories-copy-stack">
                  {LANDING_CHAPTERS.map((s, i) => (
                    <div
                      key={s.id}
                      id={`story-${s.id}`}
                      className={`esi-landing__stories-copy-slide ${i === active ? "is-active" : ""}`}
                      aria-hidden={i !== active}
                      role="tabpanel"
                    >
                      <ChapterNarrative story={s} active={i === active} beat={i === active ? beat : 0} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="esi-landing__stories-laptop-hero">
                <ChapterLaptopStage
                  activeIndex={active}
                  beat={beat}
                  flopDirection={flopDir}
                  renderScreen={renderScreen}
                />
              </div>

              <div className="esi-landing__stories-rail-below">
                <ChapterStoryRail active={active} onSelect={scrollToBeat} />
              </div>
            </div>
          ) : (
            <>
              <div className="esi-landing__stories-copy-column">
                <div className="esi-landing__stories-copy-stack">
                  {LANDING_CHAPTERS.map((s, i) => (
                    <div
                      key={s.id}
                      id={`story-${s.id}`}
                      className={`esi-landing__stories-copy-slide ${i === active ? "is-active" : ""}`}
                      aria-hidden={i !== active}
                      role="tabpanel"
                    >
                      <ChapterNarrative story={s} active={i === active} beat={i === active ? beat : 0} />
                    </div>
                  ))}
                </div>
                <ChapterStoryRail active={active} onSelect={scrollToBeat} />
              </div>

              <div className="esi-landing__stories-laptop-hero">
                <ChapterLaptopStage
                  activeIndex={active}
                  beat={beat}
                  flopDirection={flopDir}
                  renderScreen={renderScreen}
                />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function LandingFeatureStories() {
  return (
    <section className="esi-landing__stories" aria-label="Branching chapters">
      <div className="mx-auto w-full max-w-6xl px-6 md:px-10">
        <div className="esi-landing__section-intro">
          <LandingAppleLead strong={LANDING_CHAPTERS_INTRO.strong} soft={LANDING_CHAPTERS_INTRO.soft} />
        </div>
      </div>
      <StoriesScrollStage />
    </section>
  );
}
