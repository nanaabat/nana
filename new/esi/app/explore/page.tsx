import Link from "next/link";
import { ExploreDesignersGrid } from "@/components/explore/ExploreDesignersGrid";
import { ExploreTimeMachineFeed } from "@/components/explore/ExploreTimeMachineFeed";
import { LandingAppleLead } from "@/components/landing-aba/LandingAppleLead";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { FREE_SIGNUP } from "@/lib/copy/free-signup";
import { listExploreFeedItems } from "@/lib/db/explore-feed";
import { listExploreDesigners } from "@/lib/db/profiles";
import "@/app/signup-chronicle.css";
import "@/app/workspace.css";

export const dynamic = "force-dynamic";

export default async function ExplorePage() {
  const [designers, feedItems] = await Promise.all([
    listExploreDesigners(48),
    listExploreFeedItems(64),
  ]);

  return (
    <div className="esi-signup-page esi-signup-page--explore">
      <div className="esi-signup__ambient" aria-hidden>
        <div className="esi-signup__glow esi-signup__glow--left" />
      </div>

      <header className="esi-signup__header">
        <EsiHomeLink className="esi-signup__logo">
          <EsiLogo />
        </EsiHomeLink>
        <nav className="esi-signup__nav" aria-label="Site">
          <Link href="/signup">Get started</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/login">Sign in</Link>
        </nav>
      </header>

      <main className="esi-signup__explore-main">
        <p className="esi-signup__eyebrow">{FREE_SIGNUP.eyebrow}</p>
        <h1 className="esi-signup__title">{FREE_SIGNUP.explore.title}</h1>
        <LandingAppleLead
          strong="Designers on II.I."
          soft="Browse finished work — then walk the design process and behind the scenes on every post."
        />
        <p className="esi-signup__lede">{FREE_SIGNUP.explore.lede}</p>

        <ExploreTimeMachineFeed items={feedItems} />

        <section className="esi-explore-designers" aria-labelledby="explore-designers-heading">
          <h2 id="explore-designers-heading" className="esi-explore-designers__title">
            Designers
          </h2>
          <p className="esi-explore-designers__lede">
            Jump to a profile — pulse, feed, and process lanes on each page.
          </p>
          <ExploreDesignersGrid designers={designers} />
        </section>
      </main>
    </div>
  );
}
