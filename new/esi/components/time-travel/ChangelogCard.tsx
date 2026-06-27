import Link from "next/link";
import type { ChangelogEntry } from "@/lib/copy/changelog";

type Props = {
  item: ChangelogEntry;
  variant?: "card" | "row";
};

export function ChangelogCard({ item, variant = "card" }: Props) {
  const href = `/changelog/${item.slug}`;

  if (variant === "row") {
    return (
      <Link href={href} className="esi-tt-news__row">
        <div className="esi-tt-news__row-meta">
          <span className="esi-tt-news__tag">{item.era}</span>
          <time dateTime={item.date} className="esi-tt-news__date">
            {item.dateLabel}
          </time>
        </div>
        <div className="esi-tt-news__row-body">
          <h2 className="esi-tt-news__row-title">{item.title}</h2>
          <p className="esi-tt-news__row-teaser">{item.teaser}</p>
        </div>
        <span className="esi-tt-news__row-arrow" aria-hidden>
          →
        </span>
      </Link>
    );
  }

  return (
    <Link href={href} className="esi-tt-news__card">
      <div className="esi-tt-news__card-meta">
        <span className="esi-tt-news__tag">{item.era}</span>
        <time dateTime={item.date} className="esi-tt-news__date">
          {item.dateLabel}
        </time>
      </div>
      <p className="esi-tt-news__card-title">{item.title}</p>
    </Link>
  );
}
