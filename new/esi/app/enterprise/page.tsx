import type { Metadata } from "next";
import { EnterprisePageView } from "@/components/enterprise/EnterprisePageView";
import { EnterpriseShell } from "@/components/enterprise/EnterpriseShell";
import { enterpriseHero } from "@/lib/enterprise/enterprise-content";
import { buildPageMetadata } from "@/lib/seo/site-metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Enterprise · Esi",
  description: enterpriseHero.line,
  path: "/enterprise",
});

export default function EnterprisePage() {
  return (
    <EnterpriseShell>
      <EnterprisePageView />
    </EnterpriseShell>
  );
}
