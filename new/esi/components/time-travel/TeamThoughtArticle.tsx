import Link from "next/link";
import type { TeamThoughtItem } from "@/lib/copy/team-thoughts";

type Props = {
  item: TeamThoughtItem;
};

export function TeamThoughtArticle({ item }: Props) {
  return (
    <article className="esi-tt-article">
      <header className="esi-tt-article__head">
        <div className="esi-tt-article__meta">
          <span className="esi-tt-news__tag">{item.tag}</span>
          <time dateTime={item.date} className="esi-tt-news__date">
            {item.dateLabel}
          </time>
        </div>
        <h1 className="esi-tt-article__title">{item.title}</h1>
        <p className="esi-tt-article__teaser">{item.teaser}</p>
      </header>

      <div className="esi-tt-article__thoughts">
        {item.thoughts.map((paragraph) => (
          <p key={paragraph.slice(0, 48)}>{paragraph}</p>
        ))}
      </div>

      {item.building && item.building.length > 0 ? (
        <section className="esi-tt-article__building" aria-labelledby="building-heading">
          <h2 id="building-heading">What we&apos;re working on</h2>
          <ul>
            {item.building.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {item.community ? (
        <aside className="esi-tt-article__community">
          <p className="esi-tt-article__community-label">Community</p>
          <p>{item.community}</p>
          <div className="esi-tt-article__community-actions">
            <Link href="/beta" className="esi-tt-article__cta">
              Join the beta
            </Link>
            <Link href="/time-travel" className="esi-tt-article__cta-secondary">
              All team notes
            </Link>
          </div>
        </aside>
      ) : null}
    </article>
  );
}
