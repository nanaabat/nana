"use client";

import Link from "next/link";
import { landing } from "@/components/landing-aba/landing-content";
import { useLandingMe } from "@/components/landing-aba/LandingMeProvider";
import { BEGIN_PATH } from "@/lib/auth/returning-visitor";

type Variant = "hero" | "film" | "closing";

const variantClass: Record<Variant, string> = {
  hero: "esi-landing__begin group",
  film: "esi-landing__film-cta",
  closing: "esi-landing__begin group mt-8 inline-flex",
};

/**
 * Session-aware Begin / Open CTA. Auth resolves client-side so `/` stays static-fast.
 */
export function LandingCta({
  variant = "hero",
  className = "",
  label: labelOverride,
  signedInLabel: signedInLabelOverride,
}: {
  variant?: Variant;
  className?: string;
  label?: string;
  signedInLabel?: string;
}) {
  const { me, ready } = useLandingMe();
  const href = me ? "/workspace" : BEGIN_PATH;
  const label = me
    ? (signedInLabelOverride ?? landing.hero.ctaSignedIn)
    : (labelOverride ?? landing.hero.cta);
  const base = variantClass[variant];
  const merged = className ? `${base} ${className}` : base;

  if (variant === "film") {
    return (
      <Link
        href={href}
        className={merged}
        aria-busy={!ready}
        prefetch={ready ? undefined : false}
      >
        <span className="esi-landing__film-cta-bracket" aria-hidden>
          [
        </span>
        <span className="esi-landing__film-cta-label">{label}</span>
        <span className="esi-landing__film-cta-bracket" aria-hidden>
          ]
        </span>
      </Link>
    );
  }

  return (
    <Link href={href} className={merged} aria-busy={!ready} prefetch={ready ? undefined : false}>
      <span className="esi-landing__begin-bracket" aria-hidden>
        [
      </span>
      <span className="esi-landing__begin-label">{label}</span>
      <span className="esi-landing__begin-bracket" aria-hidden>
        ]
      </span>
    </Link>
  );
}
