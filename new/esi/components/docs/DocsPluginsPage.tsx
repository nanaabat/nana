import Link from "next/link";
import { DocsArticle } from "./DocsArticle";

const toc = [
  { id: "what-plugins-contain", label: "What plugins contain" },
  { id: "the-marketplace", label: "The marketplace" },
  { id: "team-marketplaces", label: "Team marketplaces" },
  { id: "required-vs-optional-plugins", label: "Required vs optional plugins" },
  { id: "publishing-plugins", label: "Publishing plugins" },
];

export function DocsPluginsPage() {
  return (
    <DocsArticle breadcrumb="Customizing" title="Plugins" toc={toc}>
      <p className="docs-lead">
        Plugins extend Esi with{" "}
        <Link href="/docs/customizing/mcp" className="docs-inline-link">
          MCP servers
        </Link>
        , rules, skills, commands, and more. Browse the{" "}
        <Link href="#the-marketplace" className="docs-inline-link">
          Esi Marketplace
        </Link>{" "}
        for curated integrations, explore community directories, or{" "}
        <Link href="/docs/customizing/plugins#publishing-plugins" className="docs-inline-link">
          build your own
        </Link>{" "}
        for your team.
      </p>

      <div className="docs-callout">
        <div className="docs-callout-ico" aria-hidden>
          i
        </div>
        <p>
          Esi CLI does not support plugins yet. Only MCP servers from plugins are supported in Cloud Agents.
        </p>
      </div>

      <h2 id="what-plugins-contain">What plugins contain</h2>
      <div className="docs-table-wrap">
        <table className="docs-table">
          <thead>
            <tr>
              <th>Component</th>
              <th>Description</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Rules</td>
              <td>Guidance and guardrails that shape how the agent behaves in your workspace.</td>
            </tr>
            <tr>
              <td>Skills</td>
              <td>Reusable workflows the agent can invoke for focused tasks.</td>
            </tr>
            <tr>
              <td>Agents</td>
              <td>Pre-configured agent presets bundled for specific products or stacks.</td>
            </tr>
            <tr>
              <td>Commands</td>
              <td>Slash-style commands that standardize common operations in chat.</td>
            </tr>
            <tr>
              <td>MCP Servers</td>
              <td>Model Context Protocol connectors for tools, data, and external APIs.</td>
            </tr>
            <tr>
              <td>Hooks</td>
              <td>Lifecycle scripts that run at defined points during agent execution.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 id="the-marketplace">The marketplace</h2>
      <p className="docs-prose">
        The marketplace lists reviewed plugins you can install with one click. Each listing describes capabilities,
        required permissions, and which surfaces (desktop, web, Cloud Agents) it supports.
      </p>

      <h2 id="team-marketplaces">Team marketplaces</h2>
      <p className="docs-prose">
        Organizations can host a private marketplace index so approved plugins appear first for members. Configure
        allowlists from your workspace admin settings on the web.
      </p>

      <h2 id="required-vs-optional-plugins">Required vs optional plugins</h2>
      <p className="docs-prose">
        Workspace owners may mark certain plugins as required so every collaborator loads the same MCP endpoints and
        rules. Optional plugins remain available but are not enforced on open.
      </p>

      <h2 id="publishing-plugins">Publishing plugins</h2>
      <p className="docs-prose">
        Package your manifest, rules, and MCP definitions in a versioned bundle. Submit listings through the
        developer console for review; after approval, your plugin appears in search and category pages.
      </p>
    </DocsArticle>
  );
}
