"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentPropsWithoutRef, MouseEvent, ReactNode } from "react";
import { scrollLandingToHero } from "@/lib/landing/landing-home-scroll";

type EsiHomeLinkProps = Omit<ComponentPropsWithoutRef<typeof Link>, "href"> & {
  children: ReactNode;
};

/** Scroll landing to top and drop section hashes. */
export function scrollLandingHome() {
  scrollLandingToHero();
}
/** Logo / wordmark — always returns to the landing page from the top. */
export function EsiHomeLink({ children, onClick, ...props }: EsiHomeLinkProps) {
  const pathname = usePathname() ?? "";

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented) return;

    const onHome = pathname === "/" || pathname === "";
    if (onHome) {
      e.preventDefault();
      scrollLandingHome();
    }
  };

  return (
    <Link href="/" {...props} onClick={handleClick}>
      {children}
    </Link>
  );
}
