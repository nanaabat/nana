import Link from "next/link";
import { ChangelogCard } from "@/components/time-travel/ChangelogCard";
import { LandingSection } from "@/components/landing-aba/LandingSection";
import { landing } from "@/components/landing-aba/landing-content";
import { fetchPublishedChangelog } from "@/lib/db/team-content";

/** Landing changelog strip — white band, light cards, time-machine copy. */
export async function LandingChangelog() {
  const entries = await fetchPublishedChangelog();
  const featured = entries.slice(0, 4);

  return (
    <LandingSection id="changelog" className="esi-changelog-band">
      <div className="esi-changelog-band__inner mx-auto max-w-6xl">
        <h2 id="changelog-heading" className="esi-changelog-band__heading">
          {landing.changelog.title}
        </h2>

        <div className="esi-tt-news__rail" role="list">
          {featured.map((item) => (
            <div key={item.slug} role="listitem" className="esi-tt-news__rail-item">
              <ChangelogCard item={item} />
            </div>
          ))}
        </div>

        <Link href="/changelog" className="esi-changelog-band__more">
          {landing.changelog.more}
          <span aria-hidden> →</span>
        </Link>
      </div>
    </LandingSection>
  );
}
