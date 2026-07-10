"use client";

import Link from "next/link";

const ITEMS = [
  {
    id: "1",
    who: "neoworld",
    text: "scrubbed your Morphline to BUILD",
    when: "2h",
  },
  {
    id: "2",
    who: "studioii",
    text: "saved Complete looks — atelier merge",
    when: "5h",
  },
  {
    id: "3",
    who: "archivist",
    text: "left a note on your process stamp",
    when: "1d",
  },
];

export function Ii1ActivityView() {
  return (
    <section className="ii1-activity" aria-label="Activity">
      <header className="ii1-activity__head">
        <h1>Activity</h1>
        <p>Scrubs, saves, and notes on your public process.</p>
      </header>
      <ul className="ii1-activity__list">
        {ITEMS.map((item) => (
          <li key={item.id} className="ii1-activity__item">
            <Link href={`/u/${item.who}`} className="ii1-activity__who">
              @{item.who}
            </Link>
            <span className="ii1-activity__text">{item.text}</span>
            <time className="ii1-activity__when">{item.when}</time>
          </li>
        ))}
      </ul>
    </section>
  );
}
