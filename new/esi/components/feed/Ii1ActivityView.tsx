"use client";

import Link from "next/link";
import { mainProfileHref } from "@/lib/ii1/line-profile";

export type Ii1ActivityItem = {
  id: string;
  who: string;
  text: string;
  when: string;
  href?: string;
};

type Props = {
  items?: Ii1ActivityItem[];
  /** When true, copy emphasizes inbound notifications (likes/reposts on your posts). */
  inbound?: boolean;
};

function relativeWhen(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days}d`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function Ii1ActivityView({ items = [], inbound = false }: Props) {
  return (
    <section className="ii1-activity" aria-label="Activity">
      <header className="ii1-activity__head">
        <h1>Activity</h1>
        <p>
          {inbound
            ? "Likes, comments, replies, forks, saves, reposts, and private message alerts on your profile."
            : "Your publishes, saves, and likes on II.I."}
        </p>
      </header>
      {items.length === 0 ? (
        <p className="ii1-search__empty">
          No activity yet. When someone loves, comments on, or forks your process, it shows up here.
        </p>
      ) : (
        <ul className="ii1-activity__list">
          {items.map((item) => (
            <li key={item.id} className="ii1-activity__item">
              <Link href={item.href ?? mainProfileHref(item.who)} className="ii1-activity__who">
                @{item.who}
              </Link>
              <span className="ii1-activity__text">{item.text}</span>
              <time className="ii1-activity__when" dateTime={item.when}>
                {relativeWhen(item.when)}
              </time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
