import { DocsArticle } from "./DocsArticle";

function titleCase(slug: string) {
  return slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function DocsStubPage({ path }: { path: string }) {
  const segments = path.split("/").filter(Boolean);
  const crumb = segments.length > 1 ? titleCase(segments[0]) : "Docs";
  const pageTitle = titleCase(segments[segments.length - 1] || "Page");
  return (
    <DocsArticle
      breadcrumb={crumb}
      title={pageTitle}
      titleAnchorId="stub"
      toc={[{ id: "stub", label: "Overview" }]}
    >
      <p className="docs-lead">
        This page is not published. Return to{" "}
        <a href="/docs/get-started/welcome" className="docs-inline-link">
          Welcome
        </a>
        ,{" "}
        <a href="/docs/get-started/models-pricing" className="docs-inline-link">
          Models
        </a>
        , or{" "}
        <a href="/docs/help" className="docs-inline-link">
          Help
        </a>
        .
      </p>
    </DocsArticle>
  );
}
