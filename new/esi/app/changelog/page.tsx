import type { Metadata } from "next";
import Link from "next/link";
import { ChangelogCard } from "@/components/time-travel/ChangelogCard";
import { ChangelogShell } from "@/components/time-travel/ChangelogShell";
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
    <ChangelogShell>
      <div className="esi-careers-hero-grid">
        <div className="esi-careers-hero-grid__copy">
          <p className="esi-changelog-hero__eyebrow">Features</p>
          <h1 className="esi-careers-hero-grid__line">{landing.changelog.title}</h1>
          <p className="esi-careers-hero-grid__body">{landing.changelog.lede}</p>
          <a href="#features" className="esi-careers-hero-grid__cta">
            All features
            <span aria-hidden> →</span>
          </a>
        </div>
        <div className="esi-careers-hero-grid__visual" aria-hidden>
          <div className="esi-careers-hero-grid__visual-frame">
            <p className="esi-careers-hero-grid__visual-caption">
              STUDIO · TIMELINE · DISK + WEB
            </p>
          </div>
        </div>
      </div>

      <section
        id="features"
        className="esi-careers-roles"
        aria-labelledby="changelog-features-heading"
      >
        <div className="esi-careers-roles__toolbar">
          <h2 id="changelog-features-heading" className="esi-careers-roles__title">
            Features
          </h2>
        </div>

        <ul className="esi-careers-roles__list">
          {entries.map((item) => (
            <li key={item.slug}>
              <ChangelogCard item={item} variant="row" />
            </li>
          ))}
        </ul>

        <p className="esi-careers-roles__count" aria-live="polite">
          {entries.length} {entries.length === 1 ? "feature" : "features"}
        </p>
      </section>

      <footer className="esi-changelog-index__foot">
        <p>
          Notes from the team?{" "}
          <Link href="/time-travel" className="esi-changelog-index__link">
            Time travel through thoughts
            <span aria-hidden> →</span>
          </Link>
        </p>
      </footer>
    </ChangelogShell>
  );
}
