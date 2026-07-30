import type { ChronicleRelation } from "@/lib/landing/chronicle-timeline";

const sw = 1.4;

export function RelationGlyph({ relation, size = 28 }: { relation: ChronicleRelation; size?: number }) {
  const s = size / 28;
  switch (relation) {
    case "branch":
      return (
        <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden>
          <g fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round">
            <path d="M 6 20 L 14 12 L 22 6" />
            <path d="M 14 12 L 14 22" />
            <path d="M 14 12 L 22 20" />
          </g>
        </svg>
      );
    case "unite":
      return (
        <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden>
          <g fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round">
            <path d="M 6 8 L 14 16 L 22 8" />
            <path d="M 6 20 L 14 12 L 22 20" />
          </g>
          <circle cx="14" cy="14" r="2.5" fill="currentColor" stroke="none" />
        </svg>
      );
    case "inherit":
      return (
        <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden>
          <g fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round">
            <path d="M 6 18 L 18 18" />
            <path d="M 18 18 L 22 14" />
            <path d="M 18 18 L 22 22" />
            <circle cx="8" cy="18" r="2" fill="currentColor" stroke="none" />
          </g>
        </svg>
      );
    case "split":
      return (
        <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden>
          <g fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round">
            <path d="M 6 14 L 14 14" />
            <path d="M 14 14 L 22 8" />
            <path d="M 14 14 L 22 20" />
          </g>
        </svg>
      );
    case "jump":
      return (
        <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden>
          <g fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeDasharray="3 3">
            <path d="M 22 10 C 16 6, 10 6, 6 14" />
          </g>
          <path d="M 5 14 L 9 11 L 9 17 Z" fill="currentColor" stroke="none" />
        </svg>
      );
    case "restore":
      return (
        <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden>
          <g fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round">
            <path d="M 20 8 A 8 8 0 1 0 20 20" />
            <path d="M 20 8 L 16 8 L 20 4" />
          </g>
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden>
          <g fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round">
            <path d="M 6 14 L 22 14" />
            <path d="M 18 10 L 22 14 L 18 18" />
          </g>
        </svg>
      );
  }
}
