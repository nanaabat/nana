import type { Metadata } from "next";
import { MarketingSignupPage } from "@/components/auth/MarketingSignupPage";
import { BECOME_A_DOUD_PATH } from "@/lib/nav/marketing-signup";
import { buildPageMetadata } from "@/lib/seo/site-metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Become a Doud · Esi",
  description: "Sign up for a free Esi account and start with Doud. No billing step.",
  path: BECOME_A_DOUD_PATH,
});

export default function BecomeADoudPage() {
  return <MarketingSignupPage variant="become-a-doud" />;
}
