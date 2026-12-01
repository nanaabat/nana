import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CareersShell } from "@/components/careers/CareersShell";
import { BETA_AGREEMENT } from "@/lib/legal/beta-program-agreements";

export const metadata: Metadata = {
  title: `Sign ${BETA_AGREEMENT.shortTitle} | Doud`,
  description: "Sign the Doud Beta Program Agreement",
};

type Props = { searchParams: Promise<{ token?: string }> };

/** Email links land here; send invitees to the full agreement with accept/submit at the bottom. */
export default async function BetaSignPage({ searchParams }: Props) {
  const { token } = await searchParams;
  const t = token?.trim();
  if (t) {
    redirect(`${BETA_AGREEMENT.href}?token=${encodeURIComponent(t)}#acceptance`);
  }
  return (
    <CareersShell>
      <section className="esi-head-lead__section" style={{ maxWidth: "36rem" }}>
        <h1 className="esi-careers-roles__title">Beta Program Agreement</h1>
        <p className="esi-head-lead__lede">
          Open the sign link from your email to read the full agreement and submit acceptance.
        </p>
      </section>
    </CareersShell>
  );
}
