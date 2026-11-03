import Link from "next/link";
import type { ReactNode } from "react";
import { isDoudSurfaceExternalHref } from "@/lib/doud/doud-surface-nav";

type Props = {
  href: string;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
};

/** Internal routes use Next Link; vault.tryesi.com and other absolutes use a plain anchor. */
export function DoudSurfaceLink({ href, className, children, onClick }: Props) {
  if (isDoudSurfaceExternalHref(href)) {
    return (
      <a href={href} className={className} rel="noopener noreferrer" onClick={onClick}>
        {children}
      </a>
    );
  }

  return (
    <Link href={href} className={className} onClick={onClick}>
      {children}
    </Link>
  );
}
