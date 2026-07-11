import Link from "next/link";
import { careersFounderStory } from "@/lib/careers/careers-content";

export function FounderStoryPage() {
  return (
    <article className="esi-careers-role esi-founder-story-page">
      <header className="esi-careers-role__header">
        <h1 className="esi-careers-role__title">{careersFounderStory.title}</h1>
        <p className="esi-careers-role__meta">Why ESI exists</p>
      </header>

      <div className="esi-careers-role__prose esi-founder-story-page__prose">
        {careersFounderStory.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>

      <footer className="esi-careers-role__footer">
        <Link href="/careers#founder-story" className="esi-careers-role__apply-btn">
          Back to careers
          <span aria-hidden> →</span>
        </Link>
      </footer>
    </article>
  );
}
