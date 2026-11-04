import type { ButtonHTMLAttributes, ReactNode } from "react";
import Link from "next/link";

export function BracketButton({ children, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={`esi-landing__begin ${className}`.trim()} {...props}>
      <span className="esi-landing__begin-bracket" aria-hidden>
        [
      </span>
      <span className="esi-landing__begin-label">{children}</span>
      <span className="esi-landing__begin-bracket" aria-hidden>
        ]
      </span>
    </button>
  );
}

export function BracketLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="esi-landing__begin">
      <span className="esi-landing__begin-bracket" aria-hidden>
        [
      </span>
      <span className="esi-landing__begin-label">{children}</span>
      <span className="esi-landing__begin-bracket" aria-hidden>
        ]
      </span>
    </Link>
  );
}
