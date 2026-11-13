import Link from "next/link";
import { ArchiveShell } from "@/components/nana-aba-turkson/ArchiveShell";
import { nanaAbaTurkson } from "@/content/nana-aba-turkson";

export function FeaturesPage() {
  return (
    <ArchiveShell current="features">
      <header className="nat-page">
        <h1>Features</h1>
        <p className="nat-lede">Recognition is listed apart from published notes.</p>
      </header>
      <section className="nat-section" aria-labelledby="recognition">
        <h2 id="recognition">Recognition</h2>
        <ul className="nat-list">
          {nanaAbaTurkson.recognition.map((item) => (
            <li key={`${item.year}-${item.title}`}>
              <p className="nat-kicker">{item.year}</p>
              <h3>{item.title}</h3>
              {item.note ? <p>{item.note}</p> : null}
              {item.href ? (
                <a className="nat-textlink" href={item.href} rel="noreferrer noopener" target="_blank">
                  {item.label ?? "Record"}
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
      <section className="nat-section" aria-labelledby="published">
        <h2 id="published">Published features</h2>
        <ul className="nat-list">
          {nanaAbaTurkson.features.map((item) => (
            <li key={item.href}>
              <h3>
                <a href={item.href} rel="noreferrer noopener" target="_blank">
                  {item.label}
                </a>
              </h3>
              {item.href === "https://github.com/nanaabat" ? (
                <p>Profile only. Repositories are not listed here as original projects.</p>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
      <p className="nat-lede">
        Revive Farms is the 2026 prize project.{" "}
        <Link href="/work/revive-farms">Open the record</Link>.
      </p>
    </ArchiveShell>
  );
}
