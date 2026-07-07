import type { ReactNode } from "react";
import { DocsToc } from "./DocsToc";

export type DocsTocItem = { id: string; label: string };

export function DocsArticle({
  breadcrumb,
  title,
  titleAnchorId,
  toc,
  tocHeading,
  /** Optional custom H1 content (e.g. AI badge + title). `title` is still used for TOC utilities. */
  heading,
  children,
}: {
  breadcrumb: string;
  title: string;
  /** Optional id for the main heading (e.g. stub anchor). */
  titleAnchorId?: string;
  toc: DocsTocItem[];
  /** Right-rail heading (default: "On this page"). Welcome uses "Start here". */
  tocHeading?: string;
  heading?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="docs-article-wrap">
      <article className="docs-article">
        <p className="docs-breadcrumb">{breadcrumb}</p>
        <h1
          id={titleAnchorId}
          className={heading ? "docs-article-h1 docs-article-h1--custom" : "docs-article-h1"}
        >
          {heading ?? title}
        </h1>
        {children}
      </article>
      <DocsToc items={toc} title={title} tocHeading={tocHeading} />
    </div>
  );
}
