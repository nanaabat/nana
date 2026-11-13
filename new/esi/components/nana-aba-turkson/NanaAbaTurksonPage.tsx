import Link from "next/link";
import { ArchiveShell } from "@/components/nana-aba-turkson/ArchiveShell";
import { ProjectCard } from "@/components/nana-aba-turkson/ProjectCard";
import { nanaAbaTurkson, selectedProjects } from "@/content/nana-aba-turkson";

/** Homepage for nanaabaturkson.com. Words live in content/nana-aba-turkson.ts. */
export function NanaAbaTurksonPage() {
  const selected = selectedProjects();
  return (
    <ArchiveShell current="home">
      <header className="nat-hero">
        <h1>{nanaAbaTurkson.name}</h1>
        <p className="nat-hero__thesis">{nanaAbaTurkson.thesis}</p>
        <p className="nat-hero__range">{nanaAbaTurkson.disciplines}</p>
        <div className="nat-actions">
          <Link className="nat-button nat-button--accent" href="/work">
            Explore My Work
          </Link>
          <Link className="nat-button" href="/about">
            About Me
          </Link>
        </div>
      </header>
      <section className="nat-section" aria-labelledby="selected-work">
        <h2 id="selected-work">Selected work</h2>
        <ol className="nat-cards">
          {selected.map((project) => (
            <li key={project.slug}>
              <ProjectCard project={project} />
            </li>
          ))}
        </ol>
      </section>
    </ArchiveShell>
  );
}
