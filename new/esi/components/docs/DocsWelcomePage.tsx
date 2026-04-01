import Link from "next/link";
import { DocsArticle } from "./DocsArticle";

const toc = [
  { id: "overview", label: "Overview" },
  { id: "next-steps", label: "Next steps" },
];

export function DocsWelcomePage() {
  return (
    <DocsArticle breadcrumb="Get Started" title="Welcome" toc={toc}>
      <p className="docs-lead" id="overview">
        Esi documentation helps you connect vaults, automate design workflows, and run agents across desktop and
        web. Start here, then follow Quickstart to create your first project.
      </p>
      <h2 id="next-steps">Next steps</h2>
      <p className="docs-prose">
        Continue to{" "}
        <Link href="/docs/get-started/quickstart" className="docs-inline-link">
          Quickstart
        </Link>{" "}
        to bind a folder, sync state, and open the design map. For plugin and MCP setup, see{" "}
        <Link href="/docs/customizing/plugins" className="docs-inline-link">
          Plugins
        </Link>
        .
      </p>
    </DocsArticle>
  );
}
