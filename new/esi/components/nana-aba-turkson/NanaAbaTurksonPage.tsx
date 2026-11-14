import {
  NANA_PAGE_TITLE,
  NANA_ROLE,
  nanaAbout,
  nanaContacts,
  nanaOtherProjects,
  nanaPresentations,
  nanaRecognition,
  nanaResearch,
  nanaWriting,
  type SiteLink,
} from "@/content/nana-aba-turkson";

function LinkRow({ links }: { links: SiteLink[] }) {
  return (
    <p>
      {links.map((link, index) => (
        <span key={link.href}>
          {index > 0 ? <span aria-hidden="true"> · </span> : null}
          <a href={link.href}>{link.label}</a>
        </span>
      ))}
    </p>
  );
}

/** Single scrolling page for nanaabaturkson.com. Words live in content/nana-aba-turkson.ts. */
export function NanaAbaTurksonPage() {
  return (
    <main className="nat">
      <header>
        <h1>{NANA_PAGE_TITLE}</h1>
        <p>{NANA_ROLE}</p>
        <LinkRow links={nanaContacts} />
      </header>

      <section className="nat-section" aria-labelledby="about">
        <h2 id="about">About</h2>
        {nanaAbout.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </section>

      <section className="nat-section" aria-labelledby="research">
        <h2 id="research">Research & Technical Work</h2>
        {nanaResearch.map((entry) => (
          <article className="nat-entry" key={entry.title}>
            <h3>{entry.title}</h3>
            {entry.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            {entry.links.length > 0 ? <LinkRow links={entry.links} /> : null}
          </article>
        ))}
      </section>

      <section className="nat-section" aria-labelledby="other-projects">
        <h2 id="other-projects">Other Projects</h2>
        {nanaOtherProjects.map((project) => (
          <article className="nat-entry" key={project.name}>
            <h3>
              {project.href ? <a href={project.href}>{project.name}</a> : project.name}
            </h3>
            <p>{project.sentence}</p>
          </article>
        ))}
      </section>

      <section className="nat-section" aria-labelledby="writing">
        <h2 id="writing">Writing</h2>
        {nanaWriting.map((piece) => (
          <article className="nat-entry" key={piece.href}>
            <h3>
              <a href={piece.href}>{piece.title}</a>
            </h3>
            <p>{piece.sentence}</p>
          </article>
        ))}
      </section>

      <section className="nat-section" aria-labelledby="presentations">
        <h2 id="presentations">Presentations & Features</h2>
        <ul>
          {nanaPresentations.map((item) => (
            <li key={`${item.year}-${item.text}`}>
              {item.year} — {item.href ? <a href={item.href}>{item.text}</a> : item.text}
            </li>
          ))}
        </ul>
      </section>

      <section className="nat-section" aria-labelledby="recognition">
        <h2 id="recognition">Recognition</h2>
        <ul>
          {nanaRecognition.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      <footer className="nat-footer">
        <p>{NANA_PAGE_TITLE}</p>
        <LinkRow links={nanaContacts} />
      </footer>
    </main>
  );
}
