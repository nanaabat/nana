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
  type NamedProject,
  type SiteLink,
} from "@/content/nana-aba-turkson";

function LinkLine({ links }: { links: SiteLink[] }) {
  if (links.length === 0) return null;
  return (
    <p>
      {links.map((link, index) => (
        <span key={link.href}>
          {index > 0 ? " | " : null}
          <a href={link.href}>{link.label}</a>
        </span>
      ))}
    </p>
  );
}

function otherProjectLinks(project: NamedProject): SiteLink[] {
  if (!project.href) return [];
  const label = project.href.includes("github.com") ? "GitHub" : project.name;
  return [{ label, href: project.href }];
}

/** Single scrolling page for nanaabaturkson.com. Words live in content/nana-aba-turkson.ts. */
export function NanaAbaTurksonPage() {
  return (
    <main className="nat">
      <header>
        <h1>{NANA_PAGE_TITLE}</h1>
        <p>{NANA_ROLE}</p>
      </header>

      <section className="nat-section" aria-labelledby="contact">
        <h2 id="contact">Contact</h2>
        <div className="nat-contact">
          {nanaContacts.map((link) => (
            <p key={link.href}>
              <a href={link.href}>{link.label}</a>
            </p>
          ))}
        </div>
      </section>

      <section className="nat-section" aria-labelledby="about">
        <h2 id="about">About</h2>
        {nanaAbout.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </section>

      <section className="nat-section" aria-labelledby="research">
        <h2 id="research">Research & Technical Work</h2>
        <ul className="nat-work">
          {nanaResearch.map((entry) => (
            <li key={entry.title}>
              <strong>{entry.title}</strong>
              {entry.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              <LinkLine links={entry.links} />
            </li>
          ))}
        </ul>
      </section>

      <section className="nat-section" aria-labelledby="other-projects">
        <h2 id="other-projects">Other Projects</h2>
        <ul className="nat-work">
          {nanaOtherProjects.map((project) => (
            <li key={project.name}>
              <strong>{project.name}</strong>
              <p>{project.sentence}</p>
              <LinkLine links={otherProjectLinks(project)} />
            </li>
          ))}
        </ul>
      </section>

      <section className="nat-section" aria-labelledby="writing">
        <h2 id="writing">Writing</h2>
        <ul className="nat-work">
          {nanaWriting.map((piece) => (
            <li key={piece.href}>
              <strong>{piece.title}</strong>
              <p>{piece.sentence}</p>
              <LinkLine links={[{ label: piece.title, href: piece.href }]} />
            </li>
          ))}
        </ul>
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
        <p>
          {nanaContacts.map((link, index) => (
            <span key={link.href}>
              {index > 0 ? " · " : null}
              <a href={link.href}>{link.label}</a>
            </span>
          ))}
        </p>
      </footer>
    </main>
  );
}
