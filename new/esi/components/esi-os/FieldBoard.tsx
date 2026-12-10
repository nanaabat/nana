"use client";

import { useRef } from "react";
import { useFrameScale } from "@/components/esi-os/use-frame-scale";

export function FieldBoard() {
  const ref = useRef<HTMLElement>(null);
  const scale = useFrameScale(ref, 1080);

  return (
    <section className="fd" id="field" ref={ref} aria-label="Field">
      <div className="fd__s" style={{ transform: `scale(${scale})` }}>
        <div className="fd__board">
          <div className="fd__rail">
            <button type="button" aria-label="Mark"><svg viewBox="0 0 16 16" width="14" height="14"><path d="M8 2.2 9.1 6.2 13.2 6.4 10.1 8.8 11 13 8 10.8 5 13 5.9 8.8 2.8 6.4 6.9 6.2Z" fill="none" stroke="currentColor" strokeWidth="1.2" /></svg></button>
            <span><i /><i /><i /><i /></span>
            <button type="button" className="fd__lens" aria-label="Lens" />
            <span><i /><i /></span>
            <button type="button" className="fd__orb" aria-label="Bay" />
          </div>
          <div className="fd__media" aria-hidden="true">
            <svg viewBox="0 0 64 48"><circle cx="18" cy="16" r="5" fill="#f4f4f4" /><path d="M6 40 22 22l10 12 8-8 16 14H6Z" fill="#f7f7f7" /></svg>
          </div>
          <div className="fd__stack" aria-hidden="true">
            <article><span /><span /></article>
            <article><span /><span /><span /></article>
            <article className="is-tall"><span /><span /></article>
            <article className="is-light"><i /></article>
          </div>
          <div className="fd__chips" aria-hidden="true">
            <div className="fd__chips-top"><span /><span /></div>
            <div className="fd__chips-row"><i /><i /><i /><i /><i /></div>
            <div className="fd__chips-row"><i /><i /><i /><i /></div>
          </div>
          <div className="fd__fan" aria-hidden="true"><span /><span /><span /></div>
        </div>
      </div>
    </section>
  );
}
