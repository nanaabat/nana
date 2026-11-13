import Link from "next/link";
import type { ArchiveProject } from "@/content/nana-aba-turkson";
import { selectedMark } from "@/content/nana-aba-turkson";

export function ProjectCard({ project }: { project: ArchiveProject }) {
  const mark = selectedMark(project);
  return (
    <article className="nat-card">
      <p className="nat-kicker">
        {[mark, project.year].filter(Boolean).join("  ")}
      </p>
      <h3>
        <Link href={`/work/${project.slug}`}>{project.title}</Link>
      </h3>
      <p className="nat-kicker">{project.cardCategory}</p>
      <p className="nat-summary">{project.summary}</p>
      {project.cardLink ? (
        <a className="nat-textlink" href={project.cardLink.href} rel="noreferrer noopener" target="_blank">
          {project.cardLink.label}
        </a>
      ) : null}
    </article>
  );
}
