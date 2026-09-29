"use client";

import { useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { SectionEyebrow } from "@/components/doud-campus/SectionEyebrow";
import { Timeline } from "@/components/doud-campus/Timeline";
import {
  DOUD_CAMPUS_WELCOME_BODY,
  DOUD_CAMPUS_WELCOME_CHAIN_BODY,
  DOUD_CAMPUS_WELCOME_CHAIN_CTA,
  DOUD_CAMPUS_WELCOME_CHAIN_EYEBROW,
  DOUD_CAMPUS_WELCOME_CHAIN_LINES,
  DOUD_CAMPUS_WELCOME_CHAIN_TITLE,
  DOUD_CAMPUS_WELCOME_CLOSE_LEAD,
  DOUD_CAMPUS_WELCOME_CLOSE_LINE,
  DOUD_CAMPUS_WELCOME_GOT_YOU,
  DOUD_CAMPUS_WELCOME_HEADLINE,
  DOUD_CAMPUS_WELCOME_IN,
  DOUD_CAMPUS_WELCOME_MARK,
  DOUD_CAMPUS_WELCOME_MEANING,
  DOUD_CAMPUS_WELCOME_MOMENTS,
  DOUD_CAMPUS_WELCOME_MONTHS_EYEBROW,
  DOUD_CAMPUS_WELCOME_MONTHS_TITLE,
  DOUD_CAMPUS_WELCOME_PHONETIC,
  DOUD_CAMPUS_WELCOME_SUNDAY_BODY,
  DOUD_CAMPUS_WELCOME_SUNDAY_CTA,
  DOUD_CAMPUS_WELCOME_SUNDAY_EYEBROW,
  DOUD_CAMPUS_WELCOME_SUNDAY_LINK,
  DOUD_CAMPUS_WELCOME_SUNDAY_OPENS,
  DOUD_CAMPUS_WELCOME_SUNDAY_TITLE,
} from "@/lib/doud-campus/welcome-copy";

function WelcomeLink({ href, children }: { href: string; children: string }) {
  const className = "esi-doud-welcome__cta";
  const body = (
    <>
      {children}
      <span aria-hidden="true"> →</span>
    </>
  );
  if (href.startsWith("#")) {
    return (
      <a className={className} href={href}>
        {body}
      </a>
    );
  }
  return (
    <Link className={className} href={href}>
      {body}
    </Link>
  );
}

export function DoudCampusWelcome({
  notice,
  planHref,
  chainHref = "#make-something-possible",
  chainLabel = DOUD_CAMPUS_WELCOME_CHAIN_CTA,
}: {
  notice?: string | null;
  planHref?: string | null;
  chainHref?: string;
  chainLabel?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const blocks = [...root.querySelectorAll<HTMLElement>(".esi-doud-welcome__block, .esi-doud-welcome__moment")];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      blocks.forEach((el) => el.classList.add("is-in"));
      return;
    }

    const scroller = root.closest(".esi-workspace__content");
    const viewTop = scroller instanceof HTMLElement ? scroller.getBoundingClientRect().top : 0;
    const viewBottom = scroller instanceof HTMLElement ? scroller.getBoundingClientRect().bottom : window.innerHeight;
    blocks.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < viewBottom * 0.94 && rect.bottom > viewTop) el.classList.add("is-in");
    });
    root.classList.add("is-ready");

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        });
      },
      { root: scroller instanceof HTMLElement ? scroller : null, threshold: 0.22 },
    );
    blocks.forEach((el) => {
      if (!el.classList.contains("is-in")) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  return (
    <div ref={rootRef} className="esi-doud-welcome">
      {notice ? (
        <p className="esi-doud-welcome__notice" role="status">
          {notice}
        </p>
      ) : null}

      <section className="esi-doud-welcome__block esi-doud-welcome__hero" aria-labelledby="doud-welcome-title">
        <h1 id="doud-welcome-title" className="esi-doud-welcome__title">
          {DOUD_CAMPUS_WELCOME_HEADLINE}
        </h1>
        <p className="esi-doud-welcome__phonetic">{DOUD_CAMPUS_WELCOME_PHONETIC}</p>
        <p className="esi-doud-welcome__meaning">{DOUD_CAMPUS_WELCOME_MEANING}</p>
        <h2 className="esi-doud-welcome__in">{DOUD_CAMPUS_WELCOME_IN}</h2>
        <p className="esi-doud-welcome__body">{DOUD_CAMPUS_WELCOME_BODY}</p>
        <p className="esi-doud-welcome__assure">{DOUD_CAMPUS_WELCOME_GOT_YOU}</p>
        {planHref ? (
          <p className="esi-doud-welcome__plan">
            <WelcomeLink href={planHref}>Doud</WelcomeLink>
          </p>
        ) : null}
      </section>

      <section id="sunday" className="esi-doud-welcome__block" aria-labelledby="doud-welcome-sunday">
        <SectionEyebrow>{DOUD_CAMPUS_WELCOME_SUNDAY_EYEBROW}</SectionEyebrow>
        <h2 id="doud-welcome-sunday" className="esi-doud-welcome__headline">
          {DOUD_CAMPUS_WELCOME_SUNDAY_TITLE}
        </h2>
        <p className="esi-doud-welcome__body">{DOUD_CAMPUS_WELCOME_SUNDAY_BODY}</p>
        <div className="esi-doud-welcome__openings">
          {DOUD_CAMPUS_WELCOME_SUNDAY_OPENS.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
        <p className="esi-doud-welcome__body">{DOUD_CAMPUS_WELCOME_SUNDAY_LINK}</p>
        <p className="esi-doud-welcome__cta-row">
          <WelcomeLink href="#the-next-3-months">{DOUD_CAMPUS_WELCOME_SUNDAY_CTA}</WelcomeLink>
        </p>
      </section>

      <section id="the-next-3-months" className="esi-doud-welcome__block" aria-labelledby="doud-welcome-months">
        <SectionEyebrow>{DOUD_CAMPUS_WELCOME_MONTHS_EYEBROW}</SectionEyebrow>
        <h2 id="doud-welcome-months" className="esi-doud-welcome__headline">
          {DOUD_CAMPUS_WELCOME_MONTHS_TITLE}
        </h2>
        <Timeline moments={DOUD_CAMPUS_WELCOME_MOMENTS} />
      </section>

      <section id="your-doud-chain" className="esi-doud-welcome__block" aria-labelledby="doud-welcome-chain">
        <SectionEyebrow>{DOUD_CAMPUS_WELCOME_CHAIN_EYEBROW}</SectionEyebrow>
        <h2 id="doud-welcome-chain" className="esi-doud-welcome__headline">
          {DOUD_CAMPUS_WELCOME_CHAIN_TITLE}
        </h2>
        <p className="esi-doud-welcome__body">{DOUD_CAMPUS_WELCOME_CHAIN_BODY}</p>
        <div className="esi-doud-welcome__manifesto">
          {DOUD_CAMPUS_WELCOME_CHAIN_LINES.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
        <p className="esi-doud-welcome__cta-row">
          <WelcomeLink href={chainHref}>{chainLabel}</WelcomeLink>
        </p>
      </section>

      <section id="make-something-possible" className="esi-doud-welcome__block esi-doud-welcome__end" aria-labelledby="doud-welcome-close">
        <h2 id="doud-welcome-close" className="esi-doud-welcome__close">
          <span>{DOUD_CAMPUS_WELCOME_CLOSE_LEAD}</span>
          <span>{DOUD_CAMPUS_WELCOME_CLOSE_LINE}</span>
        </h2>
        <p className="esi-doud-welcome__mark">{DOUD_CAMPUS_WELCOME_MARK}</p>
      </section>
    </div>
  );
}
