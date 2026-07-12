import type { Metadata } from "next";
import { CareersShell } from "@/components/careers/CareersShell";
import { BetaSignClient } from "@/components/beta/BetaSignClient";
import { BETA_AGREEMENT } from "@/lib/legal/beta-program-agreements";

export const metadata: Metadata = {
  title: `Sign ${BETA_AGREEMENT.shortTitle} | Esi`,
  description: "Sign the Esi Beta Program Agreement",
};

type Props = { searchParams: Promise<{ token?: string }> };

export default async function BetaSignPage({ searchParams }: Props) {
  const { token } = await searchParams;
  return (
    <CareersShell>
      <section className="esi-head-lead__section" style={{ maxWidth: "36rem" }}>
        <h1 className="esi-careers-roles__title">Beta Program Agreement</h1>
        {!token?.trim() ? (
          <p className="esi-head-lead__lede">
            Open the sign link from your email to confirm the Beta Program Agreement.
          </p>
        ) : (
          <BetaSignClient token={token.trim()} />
        )}
      </section>
    </CareersShell>
  );
}