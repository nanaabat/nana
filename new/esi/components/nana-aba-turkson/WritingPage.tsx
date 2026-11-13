import Link from "next/link";
import { ArchiveShell } from "@/components/nana-aba-turkson/ArchiveShell";
import { nanaAbaTurkson, type ArchiveArticle } from "@/content/nana-aba-turkson";

function groups(articles: ArchiveArticle[]) {
  const map = new Map<string, ArchiveArticle[]>();
  for (const article of articles) {
    const list = map.get(article.category) ?? [];
    list.push(article);
    map.set(article.category, list);
  }
  return [...map.entries()];
}

export function WritingPage() {
  const published = groups(nanaAbaTurkson.articles);
  return (
    <ArchiveShell current="writing">
      <header className="nat-page">
        <h1>Writing</h1>
        <p className="nat-lede">Technical writing. Empty categories stay off this page until there is a piece.</p>
      </header>
      {published.map(([category, articles]) => (
        <section key={category} className="nat-section" aria-labelledby={`writing-${category}`}>
          <h2 id={`writing-${category}`}>{category}</h2>
          <ul className="nat-list">
            {articles.map((article) => (
              <li key={article.slug}>
                <p className="nat-kicker">{article.year}</p>
                <h3>
                  <Link href={`/writing/${article.slug}`}>{article.title}</Link>
                </h3>
                <p>{article.summary}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </ArchiveShell>
  );
}

export function ArticlePage({ article }: { article: ArchiveArticle }) {
  return (
    <ArchiveShell current="writing">
      <article className="nat-page">
        <Link className="nat-back" href="/writing">
          Writing
        </Link>
        <p className="nat-kicker">
          {article.year} · {article.category}
        </p>
        <h1>{article.title}</h1>
        <p className="nat-lede">{article.summary}</p>
        <p>
          <a className="nat-textlink" href={article.href} rel="noreferrer noopener" target="_blank">
            Read on Medium
          </a>
        </p>
      </article>
    </ArchiveShell>
  );
}
