"use client";

import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { EsiLogo } from "@/components/brand/EsiLogo";

/** Matches landing site bar mark size (shared PNG/SVG assets via EsiLogoMark). */
export const ESI_MARKETING_LOGO_MARK_SIZE = 26;

type MarketingHeaderLogoProps = {
  className?: string;
  "aria-label"?: string;
};

/** Marketing header e mark: same asset and size as the main landing bar. */
export function MarketingHeaderLogo({
  className = "esi-site-bar__logo",
  "aria-label": ariaLabel = "Esi home",
}: MarketingHeaderLogoProps) {
  return (
    <EsiHomeLink className={className} aria-label={ariaLabel} surface="marketing">
      <EsiLogo markOnly markSize={ESI_MARKETING_LOGO_MARK_SIZE} />
    </EsiHomeLink>
  );
}
