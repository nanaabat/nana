import type { Metadata } from "next";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { DoudModelWorldPage } from "@/components/product/DoudModelWorldPage";
import { ProductThemeForce } from "@/components/product/ProductThemeForce";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { DOUD_MODEL_DISPLAY, DOUD_MODEL_WORLD_PATH } from "@/lib/doud/model-display";
import { TAKE_BACK_YOUR_TIME_LABEL } from "@/lib/nav/marketing-signup";
import { DOOD_NAME } from "@/lib/ooo/dood";
import { buildPageMetadata } from "@/lib/seo/site-metadata";

export const metadata: Metadata = buildPageMetadata({
  title: `${TAKE_BACK_YOUR_TIME_LABEL} · Esi`,
  description: `${DOOD_NAME} rewinds, fast-forwards, collaborates, and preserves. ${DOUD_MODEL_DISPLAY.echo}, ${DOUD_MODEL_DISPLAY.orwrd}, ${DOUD_MODEL_DISPLAY.mist}, and ${DOUD_MODEL_DISPLAY.inum} are characteristics of ${DOOD_NAME}.`,
  path: DOUD_MODEL_WORLD_PATH,
});

export default function TakeBackYourTimePage() {
  return (
    <div className="esi-product-shell">
      <ProductThemeForce />
      <LandingMeProvider>
        <LandingSiteHeader />
      </LandingMeProvider>
      <DoudModelWorldPage />
      <EsiSiteFooter className="esi-product-shell__footer" variant="landing" />
    </div>
  );
}
