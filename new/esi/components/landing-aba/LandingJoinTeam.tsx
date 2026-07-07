import Link from "next/link";
import { LandingSection } from "@/components/landing-aba/LandingSection";
import { landing } from "@/components/landing-aba/landing-content";

/** Join us — white landing band between changelog and team notes. */
export function LandingJoinTeam() {
  const mailto = `mailto:${landing.joinTeam.email}?subject=${encodeURIComponent("Esi — team openings")}`;

  return (
    <LandingSection id="join" className="esi-join-team">
      <div className="esi-join-team__grid mx-auto max-w-6xl">
        <div className="esi-join-team__copy">
          <p className="esi-join-team__line">{landing.joinTeam.line}</p>
          <a href={mailto} className="esi-join-team__cta">
            {landing.joinTeam.cta}
            <span aria-hidden> →</span>
          </a>
          <Link href="/join" className="esi-join-team__page-link">
            Openings &amp; team →
          </Link>
        </div>
        <div className="esi-join-team__visual" aria-hidden>
          <div className="esi-join-team__visual-frame">
            <p className="esi-join-team__visual-caption">Studio · timeline · disk + web</p>
          </div>
        </div>
      </div>
    </LandingSection>
  );
}
