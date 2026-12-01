import { DoudSiteFooter } from "@/components/site/DoudSiteFooter";
import type { SiteFooterVariant } from "@/components/site/site-footer";

type EsiSiteFooterProps = {
  className?: string;
  /** Kept so older call sites still compile. The public footer is the Doud bar. */
  variant?: SiteFooterVariant;
};

export async function EsiSiteFooter({ className = "" }: EsiSiteFooterProps) {
  return <DoudSiteFooter className={className} />;
}
