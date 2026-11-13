import Link from "next/link";
import { ArchiveShell } from "@/components/nana-aba-turkson/ArchiveShell";
import { ExternalEmbed, LinkList } from "@/components/nana-aba-turkson/ExternalEmbed";
import { Gallery, type ArchiveImage } from "@/components/nana-aba-turkson/Gallery";
import type { ArchiveProject } from "@/content/nana-aba-turkson";
import { selectedMark } from "@/content/nana-aba-turkson";

export function ProjectView({
  project,
  images = [],
}: {
  project: ArchiveProject;
  images?: ArchiveImage[];
}) {
  const mark = selectedMark(project);
  return (
    <ArchiveShell current="work">
      <article className="nat-page">
        <Link className="nat-back" href="/work">
          Work
        </Link>
        <p className="nat-kicker">{[mark, project.year].filter(Boolean).join("  ")}</p>
        <h1>{project.title}</h1>
        <p className="nat-lede">{project.subtitle}</p>
        <div className="nat-meta">
          <p className="nat-kicker">{project.cardCategory}</p>
        </div>
        <p className="nat-lede">{project.summary}</p>
        <Gallery images={images} />
        {project.media?.map((item) => (
          <ExternalEmbed key={item.href} item={item} />
        ))}
        {project.sections.map((section) => (
          <section key={section.heading} className="nat-block">
            <h2>{section.heading}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            {section.points ? (
              <ul>
                {section.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
        {project.technologies ? (
          <section className="nat-block">
            <h2>Technologies</h2>
            <ul>
              {project.technologies.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ) : null}
        {project.collaborators ? (
          <section className="nat-block">
            <h2>Collaborators</h2>
            <ul>
              {project.collaborators.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ) : null}
        {project.links ? (
          <section className="nat-block">
            <h2>Links</h2>
            <LinkList items={project.links} />
          </section>
        ) : null}
        {project.related ? (
          <section className="nat-block">
            <h2>See also</h2>
            <ul>
              {project.related.map((item) => (
                <li key={item.href}>
                  <Link href={item.href}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </article>
    </ArchiveShell>
  );
}
