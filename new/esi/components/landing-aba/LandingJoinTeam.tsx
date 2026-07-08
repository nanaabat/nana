import Link from "next/link";
import { LandingSection } from "@/components/landing-aba/LandingSection";
import { landing } from "@/components/landing-aba/landing-content";

/** Careers band on landing between changelog and team notes. */
export function LandingJoinTeam() {
  return (
    <LandingSection id="join" className="esi-join-team">
      <div className="esi-join-team__grid mx-auto max-w-6xl">
        <div className="esi-join-team__copy">
          <p className="esi-join-team__line">{landing.joinTeam.line}</p>
          <Link href="/careers" className="esi-join-team__cta">
            {landing.joinTeam.cta}
            <span aria-hidden> →</span>
          </Link>
          <Link href="/careers" className="esi-join-team__page-link">
            Open roles →
          </Link>
        </div>        <div className="esi-join-team__visual" aria-hidden>
          <div className="esi-join-team__visual-frame">
            <p className="esi-join-team__visual-caption">Studio · timeline · disk + web</p>
          </div>
        </div>
      </div>
    </LandingSection>
  );
}
