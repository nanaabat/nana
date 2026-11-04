"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentPropsWithoutRef, MouseEvent, ReactNode } from "react";
import { useLandingMe } from "@/components/landing-aba/LandingMeProvider";
import { resolveEsiHomeHref, type EsiHomeSurface } from "@/lib/brand/esi-home-href";
import { scrollLandingToHero } from "@/lib/landing/landing-home-scroll";

type EsiHomeLinkProps = Omit<ComponentPropsWithoutRef<typeof Link>, "href"> & {
  children: ReactNode;
  /** Marketing shells stay on `/`. App shells use workspace when signed in. */
  surface?: EsiHomeSurface;
  /** Set when the server already knows the viewer is signed in. */
  signedIn?: boolean;
};

/** Scroll landing to top and drop section hashes. */
export function scrollLandingHome() {
  scrollLandingToHero();
}
/** Logo / wordmark: marketing returns to `/`; signed-in app routes return to workspace. */
export function EsiHomeLink({
  children,
  onClick,
  surface = "auto",
  signedIn,
  ...props
}: EsiHomeLinkProps) {
  const pathname = usePathname() ?? "";
  const { me } = useLandingMe();
  const href = resolveEsiHomeHref(pathname, signedIn ?? Boolean(me), surface);

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented) return;

    const onLanding = href === "/" && (pathname === "/" || pathname === "");
    if (onLanding) {
      e.preventDefault();
      scrollLandingHome();
    }
  };

  return (
    <Link href={href} {...props} onClick={handleClick}>
      {children}
    </Link>
  );
}
