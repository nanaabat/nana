"use client";

type Props = {
  quotes: readonly string[];
  caption: string;
  /** CSS prefix: careers or enterprise hero-grid visual classes. */
  variant?: "careers" | "enterprise";
};

export function FounderQuoteCard({
  quotes,
  caption,
  variant = "careers",
}: Props) {
  const quote = quotes[0] ?? "";
  const root =
    variant === "enterprise"
      ? "esi-enterprise-hero-grid"
      : "esi-careers-hero-grid";

  return (
    <div className={`${root}__visual`} aria-hidden>
      <div className={`${root}__visual-frame esi-founder-quote-card`}>
        <div className={`${root}__visual-chrome`}>
          <span />
          <span />
          <span />
        </div>
        <div className={`${root}__visual-tabs`}>
          {quotes.length > 1 ? (
            quotes.map((_, i) => (
              <span key={i} className={i === 0 ? "is-active" : undefined}>
                {String(i + 1).padStart(2, "0")}
              </span>
            ))
          ) : (
            <span className="is-active">Story</span>
          )}
        </div>
        <blockquote className="esi-founder-quote-card__quote">{quote}</blockquote>
        <p className={`${root}__visual-caption`}>{caption}</p>
      </div>
    </div>
  );
}
