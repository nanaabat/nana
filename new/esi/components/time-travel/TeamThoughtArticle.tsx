import Link from "next/link";
import type { TeamThoughtItem } from "@/lib/copy/team-thoughts";

type Props = {
  item: TeamThoughtItem;
};

export function TeamThoughtArticle({ item }: Props) {
  return (
    <article className="esi-team-note">
      <header className="esi-team-note__header">
        <div className="esi-team-note__meta">
          <span className="esi-team-note__tag">{item.tag}</span>
          <time dateTime={item.date} className="esi-team-note__date">
            {item.dateLabel}
          </time>
        </div>
        <h1 className="esi-team-note__title">{item.title}</h1>
        <p className="esi-team-note__teaser">{item.teaser}</p>
      </header>

      <div className="esi-team-note__prose">
        {item.thoughts.map((paragraph) => (
          <p key={paragraph.slice(0, 48)}>{paragraph}</p>
        ))}
      </div>

      {item.building && item.building.length > 0 ? (
        <section className="esi-team-note__building" aria-labelledby="building-heading">
          <h2 id="building-heading">What we&apos;re working on</h2>
          <ul>
            {item.building.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {item.community ? (
        <aside className="esi-team-note__community">
          <p className="esi-team-note__community-label">Community</p>
          <p className="esi-team-note__community-copy">{item.community}</p>
          <div className="esi-team-note__community-actions">
            <Link href="/beta" className="esi-team-note__cta">
              Join the beta
            </Link>
            <Link href="/time-travel" className="esi-team-note__cta-secondary">
              All team notes
            </Link>
          </div>
        </aside>
      ) : null}
    </article>
  );
}
