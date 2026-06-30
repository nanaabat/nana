import Link from "next/link";
import { ExploreDesignersGrid } from "@/components/explore/ExploreDesignersGrid";
import { LandingAppleLead } from "@/components/landing-aba/LandingAppleLead";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { FREE_SIGNUP } from "@/lib/copy/free-signup";
import { listExploreDesigners } from "@/lib/db/profiles";
import "@/app/signup-chronicle.css";

export default async function ExplorePage() {
  const designers = await listExploreDesigners(48);

  return (
    <div className="esi-signup-page esi-signup-page--explore">
      <div className="esi-signup__ambient" aria-hidden>
        <div className="esi-signup__glow esi-signup__glow--left" />
      </div>

      <header className="esi-signup__header">
        <Link href="/" className="esi-signup__logo">
          <EsiLogo />
        </Link>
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
          strong="Designers on Esi."
          soft="Browse public portfolios — timelines, vaults, and moments shared with the world."
        />
        <p className="esi-signup__lede">{FREE_SIGNUP.explore.lede}</p>

        <ExploreDesignersGrid designers={designers} />
      </main>
    </div>
  );
}
