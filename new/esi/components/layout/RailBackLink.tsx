"use client";

import Link from "next/link";

type RailBackLinkProps = {
  /** Always the main product rail. */
  href?: string;
  label?: string;
};

function BackIcon() {
  return (
    <svg width={16} height={16} viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M10 3 5 8l5 5"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Always returns to the main product rail (not browser history). */
export function RailBackLink({
  href = "/workspace",
  label = "Back",
}: RailBackLinkProps) {
  return (
    <Link href={href} className="esi-workspace__rail-back" title="Back to main">
      <span className="esi-workspace__rail-icon">
        <BackIcon />
      </span>
      <span>{label}</span>
    </Link>
  );
}
