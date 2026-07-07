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
        This documentation page is not published yet. Return to{" "}
        <a href="/docs/get-started/welcome" className="docs-inline-link">
          Get Started — Welcome
        </a>{" "}
        or open{" "}
        <a href="/docs/customizing/plugins" className="docs-inline-link">
          Plugins
        </a>{" "}
        for customizing Esi.
      </p>
    </DocsArticle>
  );
}
