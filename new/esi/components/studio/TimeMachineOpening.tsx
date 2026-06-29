"use client";

import Link from "next/link";
import { TimeMachineOpeningDial } from "@/components/studio/TimeMachineOpeningDial";
import { TimeMachineEngineDial } from "@/components/studio/TimeMachineEngineDial";
import { TIME_MACHINE_BRAND, TIME_MACHINE_STUDIO } from "@/lib/copy/time-machine";

type TimeMachineOpeningProps = {
  mode: "loading" | "ignite-no-vault" | "ignite-awaiting";
  stamp: string;
  dialAnimate?: boolean;
  subtitle: string;
  primaryCta?: { label: string; href: string };
  secondaryCta?: { label: string; href: string };
  activePathIndex?: number;
  showTertiary?: boolean;
};

/**
 * Centered time machine opening — dial first, one breath of copy, path, CTAs.
 */
export function TimeMachineOpening({
  mode,
  stamp,
  dialAnimate = true,
  subtitle,
  primaryCta,
  secondaryCta,
  activePathIndex = 0,
  showTertiary = false,
}: TimeMachineOpeningProps) {
  const { path, tertiary } = TIME_MACHINE_STUDIO.ignition;
  const isLoading = mode === "loading";

  return (
    <section
      className={`esi-tm-opening${isLoading ? " esi-tm-opening--loading" : ""}`}
      aria-labelledby="tm-opening-heading"
      aria-busy={isLoading}
    >
      <TimeMachineOpeningDial stamp={stamp} animate={dialAnimate} size="lg" />

      <TimeMachineEngineDial variant="opening" />

      <div className="esi-tm-opening__copy">
        <p className="esi-studio__eyebrow">{TIME_MACHINE_BRAND.eyebrow}</p>
        <h2 id="tm-opening-heading" className="esi-tm-opening__title">
          {TIME_MACHINE_BRAND.title}
        </h2>

        {isLoading ? (
          <>
            <p className="esi-tm-opening__subtitle">{TIME_MACHINE_STUDIO.loading.line}</p>
            <p className="esi-tm-opening__hint">{TIME_MACHINE_STUDIO.loading.sub}</p>
          </>
        ) : (
          <>
            <p className="esi-tm-opening__subtitle">{subtitle}</p>
            <p className="esi-tm-opening__tagline">{TIME_MACHINE_BRAND.tagline}</p>

            <ol className="esi-tm-opening__path" aria-label="Path onto the machine">
              {path.map((step, i) => (
                <li
                  key={step.label}
                  className={i === activePathIndex ? "is-active" : i < activePathIndex ? "is-done" : undefined}
                >
                  <span className="esi-tm-opening__path-label">{step.label}</span>
                  <span className="esi-tm-opening__path-hint">{step.hint}</span>
                </li>
              ))}
            </ol>

            {primaryCta || secondaryCta ? (
              <div className="esi-tm-opening__actions">
                {primaryCta ? (
                  <Link href={primaryCta.href} className="esi-workspace__cta esi-workspace__cta--primary">
                    {primaryCta.label}
                  </Link>
                ) : null}
                {secondaryCta ? (
                  <Link href={secondaryCta.href} className="esi-workspace__cta">
                    {secondaryCta.label}
                  </Link>
                ) : null}
                {showTertiary ? (
                  <Link href={tertiary.href} className="esi-tm-opening__tertiary">
                    {tertiary.label} →
                  </Link>
                ) : null}
              </div>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
