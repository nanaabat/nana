import type { Metadata } from "next";
import Link from "next/link";
import { TeamThoughtCard } from "@/components/time-travel/TeamThoughtCard";
import { TEAM_THOUGHTS } from "@/lib/copy/team-thoughts";
import { landing } from "@/components/landing/landing-content";

export const metadata: Metadata = {
  title: "Time travel through thoughts · Esi",
  description:
    "Notes from the Esi team — what we're building, why it matters, and how you can shape it.",
};

export default function TimeTravelIndexPage() {
  return (
    <div className="esi-tt-index mx-auto max-w-3xl">
      <header className="esi-tt-index__head">
        <p className="esi-tt-index__eyebrow">Notes from the team</p>
        <h1 className="esi-tt-index__title">{landing.timeTravel.title}</h1>
        <p className="esi-tt-index__lede">{landing.timeTravel.lede}</p>
      </header>

      <div className="esi-tt-index__list">
        {TEAM_THOUGHTS.map((item) => (
          <TeamThoughtCard key={item.slug} item={item} variant="row" />
        ))}
      </div>

      <footer className="esi-tt-index__foot">
        <p>
          How to use features?{" "}
          <Link href="/changelog" className="esi-tt-news__more">
            See the changelog →
          </Link>
        </p>
        <Link href="/#time-travel" className="esi-tt-index__back">
          ← Back to landing
        </Link>
      </footer>
    </div>
  );
}
