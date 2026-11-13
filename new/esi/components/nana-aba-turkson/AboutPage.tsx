import { ArchiveShell } from "@/components/nana-aba-turkson/ArchiveShell";
import { nanaAbaTurkson } from "@/content/nana-aba-turkson";

export function AboutPage() {
  const about = nanaAbaTurkson.about;
  return (
    <ArchiveShell current="about">
      <article className="nat-page nat-prose">
        <h1>About</h1>
        {about.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <section className="nat-block" aria-labelledby="education">
          <h2 id="education">Education</h2>
          <ul className="nat-list">
            {about.education.map((item) => (
              <li key={item.school}>
                <h3>{item.school}</h3>
                <p>{item.detail}</p>
              </li>
            ))}
          </ul>
        </section>
        <section className="nat-block" aria-labelledby="interests">
          <h2 id="interests">Areas of interest</h2>
          <ul className="nat-points">
            {about.interests.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
        <p className="nat-close">{about.closing}</p>
      </article>
    </ArchiveShell>
  );
}
