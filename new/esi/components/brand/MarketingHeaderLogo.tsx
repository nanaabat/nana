"use client";

import { useEffect, useState, type ReactNode } from "react";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { EsiLogo } from "@/components/brand/EsiLogo";

/** Matches landing site bar mark size (shared PNG/SVG assets via EsiLogoMark). */
export const ESI_MARKETING_LOGO_MARK_SIZE = 26;

/** Laptop / desktop only: the mark expands to "mark + Esi" on click. */
const LOGO_EXPAND_QUERY = "(min-width: 721px) and (hover: hover) and (pointer: fine)";
const LOGO_COLLAPSE_SCROLL_PX = 4;

type MarketingHeaderLogoProps = {
  className?: string;
  "aria-label"?: string;
};

/** Mascot only. Theme CSS picks the dark or light still. No circle. */
export function DoudMark() {
  return (
    <span className="esi-site-bar__doud-mark" aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element -- theme poster, no layout frame */}
      <img
        className="esi-site-bar__doud-mark-img esi-site-bar__doud-mark-img--dark"
        src="/doud-film/poster.png"
        alt=""
        draggable={false}
      />
      {/* eslint-disable-next-line @next/next/no-img-element -- theme poster, no layout frame */}
      <img
        className="esi-site-bar__doud-mark-img esi-site-bar__doud-mark-img--light"
        src="/doud-film/poster-light.png?v=2"
        alt=""
        draggable={false}
      />
    </span>
  );
}

/**
 * Both marks are in the tree. `html[data-site-mark]` shows one.
 * wedoudin.com is the mascot. esixvv.com is the ESI mark. The route cannot swap them.
 */
export function HostMarkSwitch({ esi }: { esi: ReactNode }) {
  return (
    <>
      <span className="esi-host-mark esi-host-mark--doud">
        <DoudMark />
      </span>
      <span className="esi-host-mark esi-host-mark--esi">{esi}</span>
    </>
  );
}

/**
 * Marketing E mark: same asset, size, pill, expand, and `/` link as the homepage bar.
 * On wedoudin.com the mascot replaces this mark. On esixvv.com this mark stays.
 */
export function MarketingHeaderLogo({
  className = "esi-site-bar__logo",
  "aria-label": ariaLabel = "Doud",
  includeDoudMark = true,
}: MarketingHeaderLogoProps & { includeDoudMark?: boolean }) {
  const [logoSpinning, setLogoSpinning] = useState(false);
  const [logoOpen, setLogoOpen] = useState(false);

  useEffect(() => {
    if (!logoOpen) return;
    const startY = window.scrollY;
    const mq = window.matchMedia(LOGO_EXPAND_QUERY);
    const collapse = () => setLogoOpen(false);
    const onScroll = () => {
      if (Math.abs(window.scrollY - startY) > LOGO_COLLAPSE_SCROLL_PX) collapse();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    mq.addEventListener("change", collapse);
    return () => {
      window.removeEventListener("scroll", onScroll);
      mq.removeEventListener("change", collapse);
    };
  }, [logoOpen]);

  return (
    <>
      {includeDoudMark ? (
        <span className="esi-host-mark esi-host-mark--doud">
          <DoudHeaderLogo className="esi-site-bar__doud-logo esi-landing__logo-link" />
        </span>
      ) : null}
      <span className="esi-host-mark esi-host-mark--esi">
        <EsiHomeLink
          surface="marketing"
          className={`${className}${logoSpinning ? " is-spinning" : ""}${logoOpen ? " is-open" : ""}`}
          aria-label={ariaLabel}
          onClick={(e) => {
            if (!logoOpen && window.matchMedia(LOGO_EXPAND_QUERY).matches) {
              e.preventDefault();
              setLogoOpen(true);
              return;
            }
            const link = e.currentTarget;
            link.classList.add("is-spinning");
            setLogoSpinning(true);
            const path = window.location.pathname;
            if (path === "/" || path === "") return;
            e.preventDefault();
            let gone = false;
            const go = () => {
              if (gone) return;
              gone = true;
              window.location.assign("/");
            };
            link.addEventListener("animationend", go, { once: true });
            window.setTimeout(go, 700);
          }}
          onAnimationEnd={() => setLogoSpinning(false)}
        >
          <EsiLogo markOnly markSize={ESI_MARKETING_LOGO_MARK_SIZE} />
          <span className="esi-site-bar__logo-name" aria-hidden>
            Esi
          </span>
        </EsiHomeLink>
      </span>
    </>
  );
}

/** Doud header mark: the mascot image only. No ESI logo and no circle. */
export function DoudHeaderLogo({
  className = "esi-site-bar__doud-logo",
}: {
  className?: string;
}) {
  return (
    <EsiHomeLink surface="marketing" className={className} aria-label="Doud">
      <DoudMark />
    </EsiHomeLink>
  );
}
