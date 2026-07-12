import type { Metadata } from "next";
import { CareersShell } from "@/components/careers/CareersShell";
import { HeadLeadSignClient } from "@/components/beta/HeadLeadSignClient";
import { HEAD_LEAD_AGREEMENT } from "@/lib/legal/beta-program-agreements";

export const metadata: Metadata = {
  title: `Sign ${HEAD_LEAD_AGREEMENT.shortTitle} | Esi`,
  description: "Sign the Head Beta Lead payment agreement",
};

type Props = { searchParams: Promise<{ token?: string }> };

export default async function HeadLeadSignPage({ searchParams }: Props) {
  const { token } = await searchParams;
  return (
    <CareersShell>
      <section className="esi-head-lead__section" style={{ maxWidth: "36rem" }}>
        <h1 className="esi-careers-roles__title">Payment agreement</h1>
        {!token?.trim() ? (
          <p className="esi-head-lead__lede">
            Open the sign link from your email to confirm the Head Lead contract.
          </p>
        ) : (
          <HeadLeadSignClient token={token.trim()} />
        )}
      </section>
    </CareersShell>
  );
}
