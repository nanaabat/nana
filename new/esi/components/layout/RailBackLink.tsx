"use client";

import { useRouter } from "next/navigation";
import type { MouseEvent } from "react";

type RailBackLinkProps = {
  /** Used when history cannot go back (e.g. deep link). */
  fallbackHref?: string;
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

/** History back; falls back to a safe href when there is no in-app history. */
export function RailBackLink({
  fallbackHref = "/workspace",
  label = "Back",
}: RailBackLinkProps) {
  const router = useRouter();

  function onClick(e: MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push(fallbackHref);
  }

  return (
    <button type="button" className="esi-workspace__rail-back" onClick={onClick} title="Go back">
      <span className="esi-workspace__rail-icon">
        <BackIcon />
      </span>
      <span>{label}</span>
    </button>
  );
}
