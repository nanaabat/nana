"use client";

import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";
import { Ii1LineCard } from "@/components/feed/Ii1LineCard";

type Props = {
  line: Ii1ShippedLine;
};

/** Anonymous public view for a shared Line permalink. */
export function Ii1LinePermalinkView({ line }: Props) {
  return (
    <section className="ii1-line-surface ii1-line-surface--lane" aria-label="Line">
      <header className="ii1-line-surface__head">
        <h1 className="ii1-line-surface__title">Line</h1>
      </header>
      <div className="ii1-line-feed ii1-line-feed--public">
        <ul className="ii1-line-feed__list">
          <li className="ii1-line-feed__item" id={`ii1-line-${line.id}`}>
            <Ii1LineCard line={line} showMeta allowReply={false} allowFork={false} />
          </li>
        </ul>
      </div>
    </section>
  );
}
