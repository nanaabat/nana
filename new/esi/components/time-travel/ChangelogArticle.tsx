import Link from "next/link";
import type { ChangelogEntry } from "@/lib/copy/changelog";

type Props = {
  item: ChangelogEntry;
};

export function ChangelogArticle({ item }: Props) {
  return (
    <article className="esi-changelog-article">
      <header className="esi-careers-role__header">
        <div className="esi-changelog-article__meta">
          <span className="esi-changelog-article__era">{item.era}</span>
          <time dateTime={item.date} className="esi-changelog-article__date">
            {item.dateLabel}
          </time>
        </div>
        <h1 className="esi-careers-role__title">{item.title}</h1>
        <p className="esi-careers-role__meta">{item.teaser}</p>
      </header>

      <div className="esi-careers-role__prose">
        <h2>What it is</h2>
        <p>{item.whatItIs}</p>

        <h2>How to use it</h2>
        <ol className="esi-changelog-article__steps">
          {item.howToUse.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>

      <footer className="esi-careers-role__footer">
        <Link href="/changelog" className="esi-changelog-index__link">
          All changelog entries
          <span aria-hidden> →</span>
        </Link>
      </footer>
    </article>
  );
}
