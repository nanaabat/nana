import Link from "next/link";
import {
  careersFounderStory,
  FOUNDER_CREDENTIALS,
  FOUNDER_NAME_LINE,
  type FounderStoryBlock,
} from "@/lib/careers/careers-content";

type Props = {
  /** Marketing `/about` uses the landing shell; careers detail keeps sidebar chrome. */
  variant?: "careers" | "marketing";
};

function renderBlock(block: FounderStoryBlock, index: number) {
  switch (block.kind) {
    case "lead":
      return (
        <p key={index} className="esi-founder-story-page__lead">
          {block.text}
        </p>
      );
    case "pull":
      return (
        <blockquote key={index} className="esi-founder-story-page__pull">
          {block.text}
        </blockquote>
      );
    case "section":
      return (
        <div key={index} className="esi-founder-story-page__section-break" role="presentation">
          <p className="esi-founder-story-page__section-kicker">{block.lede}</p>
          <h2 className="esi-founder-story-page__section-title">{block.title}</h2>
        </div>
      );
    case "body":
      return (
        <p key={index} className="esi-founder-story-page__body">
          {block.text}
        </p>
      );
    default: {
      const _exhaustive: never = block;
      return _exhaustive;
    }
  }
}

export function FounderStoryPage({ variant = "careers" }: Props) {
  const rootClass =
    variant === "marketing"
      ? "esi-founder-story-page esi-founder-story-page--marketing"
      : "esi-careers-role esi-founder-story-page";

  return (
    <article className={rootClass}>
      <header className="esi-careers-role__header esi-founder-story-page__header">
        <p className="esi-founder-story-page__kicker">{careersFounderStory.pageKicker}</p>
        <h1 className="esi-founder-story-page__title">
          {variant === "marketing" ? "Becoming Doud" : careersFounderStory.title}
        </h1>
        <p className="esi-founder-story-page__byline">
          <span className="esi-founder-story-page__byline-name">{FOUNDER_NAME_LINE}</span>
          <span className="esi-founder-story-page__byline-creds">{FOUNDER_CREDENTIALS}</span>
        </p>
      </header>

      <div className="esi-careers-role__prose esi-founder-story-page__prose">
        {careersFounderStory.blocks.map((block, index) => renderBlock(block, index))}
      </div>

      <footer className="esi-careers-role__footer">
        <Link href="/careers#founder-story" className="esi-careers-role__apply-btn">
          Careers
          <span aria-hidden> →</span>
        </Link>
        {variant === "marketing" ? (
          <Link href="/" className="esi-founder-story-page__home-link">
            Back to home
          </Link>
        ) : (
          <Link href="/careers#founder-story" className="esi-founder-story-page__home-link">
            Back to careers
          </Link>
        )}
      </footer>
    </article>
  );
}
