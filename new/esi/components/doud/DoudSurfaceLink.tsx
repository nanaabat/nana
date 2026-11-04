import type { ReactNode } from "react";
import { isDoudSurfaceExternalHref } from "@/lib/doud/doud-surface-nav";

type Props = {
  href: string;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
};

/** Document navigation, so a click leaves the reviewer page for Vault and II.I. */
export function DoudSurfaceLink({ href, className, children, onClick }: Props) {
  return (
    <a
      href={href}
      className={className}
      rel={isDoudSurfaceExternalHref(href) ? "noopener noreferrer" : undefined}
      onClick={onClick}
    >
      {children}
    </a>
  );
}
