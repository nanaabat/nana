import type { Metadata } from "next";
import { MarketingSignupPage } from "@/components/auth/MarketingSignupPage";
import { TAKE_BACK_YOUR_TIME_PATH } from "@/lib/nav/marketing-signup";
import { buildPageMetadata } from "@/lib/seo/site-metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Take back your time · Esi",
  description: "Create a free Esi account. No credit card or checkout.",
  path: TAKE_BACK_YOUR_TIME_PATH,
});

export default function TakeBackYourTimePage() {
  return <MarketingSignupPage variant="take-back-your-time" />;
}
