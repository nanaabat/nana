"use client";

import { useMemo, useState } from "react";
import type { ProfileMoment } from "@/types/profile";
import { MORPHO_ACTIVITY_BY_ID } from "@/lib/copy/morpho";
import { isSyntheticProjectMoment } from "@/lib/portfolio/build-public-feed";

type MorphreelStripProps = {
  moments: ProfileMoment[];
  profileHandle: string;
  profileDisplayName: string;
  profileAvatarUrl?: string;
};

const MAX_REELS = 12;

function pickMorphreels(moments: ProfileMoment[]): ProfileMoment[] {
  const withMedia = moments.filter(
    (m) =>
      Boolean(m.mediaUrl) &&
      !isSyntheticProjectMoment(m.id) &&
      (m.kind === "media" || m.kind === "behind" || m.kind === "live"),
  );
  const source = withMedia.length > 0 ? withMedia : moments.filter((m) => Boolean(m.mediaUrl));
  return source.slice(0, MAX_REELS);
}

function shortLabel(caption: string): string {
  const trimmed = caption.trim();
  if (!trimmed) return "Morphreel";
  return trimmed.length > 18 ? `${trimmed.slice(0, 16)}…` : trimmed;
}

export function MorphreelStrip({
  moments,
  profileHandle,
  profileDisplayName,
  profileAvatarUrl,
}: MorphreelStripProps) {
  const reels = useMemo(() => pickMorphreels(moments), [moments]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = reels.find((r) => r.id === activeId) ?? null;
  const morphreel = MORPHO_ACTIVITY_BY_ID.morphreel;

  if (reels.length === 0) {
    return (
      <section className="morpho-reel-strip morpho-reel-strip--empty" aria-label={morphreel.name}>
        <p className="morpho-reel-strip__eyebrow">{morphreel.name}</p>
        <p className="morpho-reel-strip__empty">
          Short process clips land here — Timorph a moment and it joins the line.
        </p>
      </section>
    );
  }

  return (
    <section className="morpho-reel-strip" aria-label={morphreel.name}>
      <div className="morpho-reel-strip__head">
        <p className="morpho-reel-strip__eyebrow">{morphreel.name}</p>
        <p className="morpho-reel-strip__lede">{morphreel.role}</p>
      </div>

      <div className="morpho-reel-strip__track" role="list">
        {reels.map((reel) => {
          const isActive = reel.id === activeId;
          return (
            <button
              key={reel.id}
              type="button"
              role="listitem"
              className={`morpho-reel-strip__item${isActive ? " is-active" : ""}`}
              onClick={() => setActiveId(isActive ? null : reel.id)}
              aria-pressed={isActive}
              aria-label={`${shortLabel(reel.caption)} by @${profileHandle}`}
            >
              <span className="morpho-reel-strip__ring" aria-hidden>
                <span className="morpho-reel-strip__thumb">
                  {reel.mediaUrl ? (
                    reel.mediaKind === "video" ? (
                      <video src={reel.mediaUrl} muted playsInline />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={reel.mediaUrl} alt="" />
                    )
                  ) : profileAvatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={profileAvatarUrl} alt="" />
                  ) : (
                    <span className="morpho-reel-strip__fallback">
                      {profileDisplayName.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </span>
              </span>
              <span className="morpho-reel-strip__label">{shortLabel(reel.caption)}</span>
            </button>
          );
        })}
      </div>

      {active ? (
        <div className="morpho-reel-strip__viewer" role="dialog" aria-label="Morphreel">
          <div className="morpho-reel-strip__viewer-media">
            {active.mediaUrl ? (
              active.mediaKind === "video" ? (
                <video src={active.mediaUrl} controls playsInline autoPlay muted />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={active.mediaUrl} alt="" />
              )
            ) : null}
          </div>
          <p className="morpho-reel-strip__viewer-caption">
            <strong>@{profileHandle}</strong> {active.caption}
          </p>
          <button
            type="button"
            className="morpho-reel-strip__viewer-close"
            onClick={() => setActiveId(null)}
          >
            Close
          </button>
        </div>
      ) : null}
    </section>
  );
}
