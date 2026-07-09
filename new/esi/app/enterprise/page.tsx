import type { Metadata } from "next";
import { EnterprisePageView } from "@/components/enterprise/EnterprisePageView";
import { EnterpriseShell } from "@/components/enterprise/EnterpriseShell";
import { enterpriseHero } from "@/lib/enterprise/enterprise-content";

export const metadata: Metadata = {
  title: "Enterprise · Esi",
  description: enterpriseHero.line,
};

export default function EnterprisePage() {
  return (
    <EnterpriseShell>
      <EnterprisePageView />
    </EnterpriseShell>
  );
}
