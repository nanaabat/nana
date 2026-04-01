"use client";

import type { DocsTocItem } from "./DocsArticle";

export function DocsToc({
  items,
  title,
  tocHeading = "On this page",
}: {
  items: DocsTocItem[];
  title: string;
  tocHeading?: string;
}) {
  return (
    <aside className="docs-toc" aria-label={tocHeading}>
      <p
        className={
          tocHeading === "Start here" || tocHeading === "Next steps"
            ? "docs-toc-heading docs-toc-heading--sentence"
            : "docs-toc-heading"
        }
      >
        {tocHeading}
      </p>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <a href={`#${item.id}`}>{item.label}</a>
          </li>
        ))}
      </ul>
      <div className="docs-toc-util">
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(typeof window !== "undefined" ? window.location.href : "");
          }}
        >
          <TocIconCopy />
          Copy page
        </button>
        <a href="mailto:support@esi.design?subject=Docs%20feedback">
          <TocIconChat />
          Share feedback
        </a>
        <a href={`/docs/help?from=${encodeURIComponent(title)}`}>
          <TocIconSquare />
          Explain more
        </a>
      </div>
    </aside>
  );
}

function TocIconCopy() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden>
      <path d="M5.5 4.5v-2a1 1 0 011-1h6a1 1 0 011 1v8a1 1 0 01-1 1h-2" />
      <rect x="2.5" y="5.5" width="8" height="8" rx="1" />
    </svg>
  );
}

function TocIconChat() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden>
      <path d="M3 4.5h10a1 1 0 011 1v5a1 1 0 01-1 1H9l-3 2v-2H3a1 1 0 01-1-1v-5a1 1 0 011-1z" />
    </svg>
  );
}

function TocIconSquare() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden>
      <rect x="3" y="3" width="10" height="10" rx="1.5" />
    </svg>
  );
}
