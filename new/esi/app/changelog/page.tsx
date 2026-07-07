import type { Metadata } from "next";
import Link from "next/link";
import { ChangelogCard } from "@/components/time-travel/ChangelogCard";
import { landing } from "@/components/landing-aba/landing-content";
import { fetchPublishedChangelog } from "@/lib/db/team-content";

export const metadata: Metadata = {
  title: "Changelog · Esi",
  description:
    "Features on the Esi timeline — pair & commit, scrub the Chronicle, lineage, reunion, fork, and more.",
};

export const dynamic = "force-dynamic";

export default async function ChangelogIndexPage() {
  const entries = await fetchPublishedChangelog();

  return (
    <div className="esi-tt-index mx-auto max-w-3xl">
      <header className="esi-tt-index__head">
        <p className="esi-tt-index__eyebrow">Features</p>
        <h1 className="esi-tt-index__title">{landing.changelog.title}</h1>
        <p className="esi-tt-index__lede">{landing.changelog.lede}</p>
      </header>

      <div className="esi-tt-index__list">
        {entries.map((item) => (
          <ChangelogCard key={item.slug} item={item} variant="row" />
        ))}
      </div>

      <footer className="esi-tt-index__foot">
        <p>
          Notes from the team?{" "}
          <Link href="/time-travel" className="esi-tt-news__more">
            Time travel through thoughts →
          </Link>
        </p>
        <Link href="/#changelog" className="esi-tt-index__back">
          ← Back to landing
        </Link>
      </footer>
    </div>
  );
}
