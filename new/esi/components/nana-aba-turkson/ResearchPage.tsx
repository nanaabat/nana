import Link from "next/link";
import { ArchiveShell } from "@/components/nana-aba-turkson/ArchiveShell";
import { nanaAbaTurkson } from "@/content/nana-aba-turkson";

export function ResearchPage() {
  return (
    <ArchiveShell current="research">
      <header className="nat-page">
        <h1>Research</h1>
        <p className="nat-lede">
          Investigations, research questions, and the presentations that came out of them.
        </p>
      </header>
      <section className="nat-section" aria-labelledby="research-questions">
        <h2 id="research-questions">Investigations</h2>
        <ul className="nat-list">
          {nanaAbaTurkson.research.map((item) => (
            <li key={item.slug}>
              <p className="nat-kicker">Research</p>
              <h3>
                <Link href={`/work/${item.slug}`}>{item.title}</Link>
              </h3>
              <p>{item.question}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="nat-section" aria-labelledby="presentations">
        <h2 id="presentations">Presentations</h2>
        <ul className="nat-list">
          {nanaAbaTurkson.presentations.map((item) => (
            <li key={`${item.year}-${item.place}`}>
              <p className="nat-kicker">
                {item.year} · {item.format}
              </p>
              <h3>{item.place}</h3>
              <p>{item.project}</p>
              {item.href ? (
                <a className="nat-textlink" href={item.href} rel="noreferrer noopener" target="_blank">
                  {item.label ?? "Record"}
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
    </ArchiveShell>
  );
}
