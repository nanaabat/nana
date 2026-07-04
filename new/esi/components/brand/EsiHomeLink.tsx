"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentPropsWithoutRef, MouseEvent, ReactNode } from "react";

type EsiHomeLinkProps = Omit<ComponentPropsWithoutRef<typeof Link>, "href"> & {
  children: ReactNode;
};

/** Scroll landing to top and drop section hashes. */
export function scrollLandingHome() {
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
  window.scrollTo({ top: 0, left: 0, behavior: "instant" in window ? ("instant" as ScrollBehavior) : "auto" });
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
