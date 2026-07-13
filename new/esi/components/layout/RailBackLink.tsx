"use client";

import { onHardNavClick } from "@/lib/nav/hard-navigate";

type RailBackLinkProps = {
  /** Main product rail (flat Chronicle / Vault / Portfolio / Models). */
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

/**
 * Leave a product folder (Portfolio, Chronicle, …) and return to the main rail.
 * Hard navigation — soft transitions after OAuth were leaving the folder rail stuck.
 * Do not use history.back() (returns to Google / auth).
 */
export function RailBackLink({
  href = "/workspace",
  label = "Back",
}: RailBackLinkProps) {
  const target = href.startsWith("/") ? href : "/workspace";

  return (
    <a
      href={target}
      className="esi-workspace__rail-back"
      title="Back to main"
      onClick={(e) => {
        // If already on /workspace, go home instead of no-op.
        if (typeof window !== "undefined" && window.location.pathname === target) {
          onHardNavClick("/", e);
          return;
        }
        onHardNavClick(target, e);
      }}
    >
      <span className="esi-workspace__rail-icon">
        <BackIcon />
      </span>
      <span>{label}</span>
    </a>
  );
}
