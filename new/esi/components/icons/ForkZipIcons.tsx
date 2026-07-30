import type { SVGProps } from "react";
import { FORK_ZIP_STROKE_WIDTH, FORK_ZIP_VIEWBOX } from "@/lib/icons/fork-zip";

type IconProps = SVGProps<SVGSVGElement> & {
  size?: number;
};

/** Git-fork style (Cursor / GitHub). Shared across ESI action rows and CTAs. */
export function ForkIcon({ size = 24, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={FORK_ZIP_VIEWBOX}
      fill="none"
      aria-hidden
      {...rest}
    >
      <circle cx="6" cy="6" r="2.25" stroke="currentColor" strokeWidth={FORK_ZIP_STROKE_WIDTH} />
      <circle cx="18" cy="6" r="2.25" stroke="currentColor" strokeWidth={FORK_ZIP_STROKE_WIDTH} />
      <circle cx="6" cy="18" r="2.25" stroke="currentColor" strokeWidth={FORK_ZIP_STROKE_WIDTH} />
      <path
        d="M6 8.25v7.5M18 8.25v1.5A5.25 5.25 0 0 1 12.75 15H6"
        stroke="currentColor"
        strokeWidth={FORK_ZIP_STROKE_WIDTH}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Zipper / rejoin. Shared across ESI action rows and CTAs. */
export function ZipIcon({ size = 24, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={FORK_ZIP_VIEWBOX}
      fill="none"
      aria-hidden
      {...rest}
    >
      <path
        d="M8 4v7.5L12 15l4-3.5V4"
        stroke="currentColor"
        strokeWidth={FORK_ZIP_STROKE_WIDTH}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8 7.5h3.5M12.5 7.5H16M8.75 10.5H11.5M12.5 10.5h2.75"
        stroke="currentColor"
        strokeWidth={FORK_ZIP_STROKE_WIDTH}
        strokeLinecap="round"
      />
      <path
        d="M12 15v5"
        stroke="currentColor"
        strokeWidth={FORK_ZIP_STROKE_WIDTH}
        strokeLinecap="round"
      />
      <circle cx="12" cy="20.25" r="1.35" stroke="currentColor" strokeWidth={FORK_ZIP_STROKE_WIDTH} />
    </svg>
  );
}
