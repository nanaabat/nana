import Link from "next/link";
import type { ChangelogEntry } from "@/lib/copy/changelog";

type Props = {
  item: ChangelogEntry;
};

export function ChangelogArticle({ item }: Props) {
  return (
    <article className="esi-tt-article">
      <header className="esi-tt-article__head">
        <div className="esi-tt-article__meta">
          <span className="esi-tt-news__tag">{item.era}</span>
          <time dateTime={item.date} className="esi-tt-news__date">
            {item.dateLabel}
          </time>
        </div>
        <h1 className="esi-tt-article__title">{item.title}</h1>
        <p className="esi-tt-article__teaser">{item.teaser}</p>
      </header>

      <section className="esi-tt-article__building" aria-labelledby="what-heading">
        <h2 id="what-heading">What it is</h2>
        <p className="esi-tt-article__what">{item.whatItIs}</p>
      </section>

      <section className="esi-tt-article__building esi-tt-article__how" aria-labelledby="how-heading">
        <h2 id="how-heading">How to use it</h2>
        <ol className="esi-tt-article__steps">
          {item.howToUse.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>

      <p className="esi-tt-article__back-link">
        <Link href="/changelog" className="esi-tt-news__more">
          ← All changelog entries
        </Link>
      </p>
    </article>
  );
}
