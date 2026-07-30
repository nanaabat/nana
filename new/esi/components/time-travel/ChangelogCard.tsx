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
      <Link href={href} className="esi-careers-role-row">
        <span className="esi-careers-role-row__copy">
          <span className="esi-careers-role-row__title">{item.title}</span>
          <span className="esi-careers-role-row__meta">
            {item.era} · {item.dateLabel}
          </span>
        </span>
        <span className="esi-careers-role-row__apply">
          Read
          <span aria-hidden> →</span>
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
