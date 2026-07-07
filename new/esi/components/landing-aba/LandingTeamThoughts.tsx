import Link from "next/link";
import { TeamThoughtCard } from "@/components/time-travel/TeamThoughtCard";
import { LandingSection } from "@/components/landing-aba/LandingSection";
import { landing } from "@/components/landing-aba/landing-content";
import { fetchPublishedTeamNews } from "@/lib/db/team-content";

/** Team notes — separate from the feature changelog. */
export async function LandingTeamThoughts() {
  const entries = await fetchPublishedTeamNews();
  const featured = entries.slice(0, 4);

  return (
    <LandingSection id="time-travel" className="esi-tt-news-band">
      <div className="esi-tt-news__inner mx-auto max-w-6xl">
        <header className="esi-tt-news__head">
          <p className="esi-tt-news__eyebrow">Notes from the team</p>
          <h2 id="time-travel-heading" className="esi-tt-news__heading">
            {landing.timeTravel.title}
          </h2>
          <p className="esi-tt-news__lede">{landing.timeTravel.lede}</p>
        </header>

        <div className="esi-tt-news__rail" role="list">
          {featured.map((item) => (
            <div key={item.slug} role="listitem" className="esi-tt-news__rail-item">
              <TeamThoughtCard item={item} />
            </div>
          ))}
        </div>

        <Link href="/time-travel" className="esi-tt-news__more">
          {landing.timeTravel.more}
          <span aria-hidden> →</span>
        </Link>
      </div>
    </LandingSection>
  );
}
