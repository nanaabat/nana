import type { ReactNode } from "react";
import { DocsToc } from "./DocsToc";

export type DocsTocItem = { id: string; label: string };

export function DocsArticle({
  breadcrumb,
  title,
  titleAnchorId,
  toc,
  children,
}: {
  breadcrumb: string;
  title: string;
  /** Optional id for the main heading (e.g. stub anchor). */
  titleAnchorId?: string;
  toc: DocsTocItem[];
  children: ReactNode;
}) {
  return (
    <div className="docs-article-wrap">
      <article className="docs-article">
        <p className="docs-breadcrumb">{breadcrumb}</p>
        <h1 id={titleAnchorId}>{title}</h1>
        {children}
      </article>
      <DocsToc items={toc} title={title} />
    </div>
  );
}
