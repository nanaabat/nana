"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

export type DocsNavLinkItem = { type: "link"; href: string; title: string };

export type DocsNavGroupItem = {
  type: "group";
  id: string;
  title: string;
  children: { href: string; title: string }[];
};

export type DocsNavItem = DocsNavLinkItem | DocsNavGroupItem;

export type DocsNavSection = {
  label: string;
  /** Default: all-caps label. Use "mixed" for Teams & Enterprise style. */
  labelVariant?: "uppercase" | "mixed";
  items: readonly DocsNavItem[];
};

export const DOCS_NAV: readonly DocsNavSection[] = [
  {
    label: "Get Started",
    items: [
      { type: "link", href: "/docs/get-started/welcome", title: "Welcome" },
      { type: "link", href: "/docs/get-started/quickstart", title: "Quickstart" },
      {
        type: "group",
        id: "models-pricing-nav",
        title: "Models & Pricing",
        children: [
          { href: "/docs/get-started/models-pricing", title: "Overview" },
          { href: "/docs/get-started/models-pricing/claude-sonnet", title: "Claude Sonnet" },
          { href: "/docs/get-started/models-pricing/claude-opus", title: "Claude 4.6 Opus" },
          { href: "/docs/get-started/models-pricing/gemini-pro", title: "Gemini 3.1 Pro" },
          { href: "/docs/get-started/models-pricing/gpt-5", title: "GPT-5.4" },
          { href: "/docs/get-started/models-pricing/gpt-codex", title: "GPT-5.3 Codex" },
          { href: "/docs/get-started/models-pricing/grok", title: "Grok 4.20" },
          { href: "/docs/get-started/models-pricing/esi-composer", title: "Composer 2" },
        ],
      },
      { type: "link", href: "/docs/get-started/changelog", title: "Changelog" },
    ],
  },
  {
    label: "Agent",
    items: [
      { type: "link", href: "/docs/agent/overview", title: "Overview" },
      { type: "link", href: "/docs/agent/planning", title: "Planning" },
      { type: "link", href: "/docs/agent/prompting", title: "Prompting" },
      { type: "link", href: "/docs/agent/debugging", title: "Debugging" },
      { type: "link", href: "/docs/agent/tools", title: "Tools" },
      { type: "link", href: "/docs/agent/parallel", title: "Parallel Agents" },
      { type: "link", href: "/docs/agent/security", title: "Security" },
    ],
  },
  {
    label: "Customizing",
    items: [
      { type: "link", href: "/docs/customizing/plugins", title: "Plugins" },
      { type: "link", href: "/docs/customizing/rules", title: "Rules" },
      { type: "link", href: "/docs/customizing/skills", title: "Skills" },
      { type: "link", href: "/docs/customizing/subagents", title: "Subagents" },
      { type: "link", href: "/docs/customizing/hooks", title: "Hooks" },
      { type: "link", href: "/docs/customizing/mcp", title: "MCP" },
    ],
  },
  {
    label: "Cloud Agents",
    items: [
      { type: "link", href: "/docs/cloud/overview", title: "Overview" },
      { type: "link", href: "/docs/cloud/setup", title: "Setup" },
      { type: "link", href: "/docs/cloud/capabilities", title: "Capabilities" },
      { type: "link", href: "/docs/cloud/bugbot", title: "Bugbot" },
      { type: "link", href: "/docs/cloud/automations", title: "Automations" },
      { type: "link", href: "/docs/cloud/best-practices", title: "Best Practices" },
    ],
  },
  {
    label: "Integrations",
    items: [
      { type: "link", href: "/docs/integrations/slack", title: "Slack" },
      { type: "link", href: "/docs/integrations/linear", title: "Linear" },
      { type: "link", href: "/docs/integrations/github", title: "GitHub" },
      { type: "link", href: "/docs/integrations/gitlab", title: "GitLab" },
      { type: "link", href: "/docs/integrations/jetbrains", title: "JetBrains" },
      { type: "link", href: "/docs/integrations/xcode", title: "Xcode" },
      { type: "link", href: "/docs/integrations/deeplinks", title: "Deeplinks" },
    ],
  },
  {
    label: "CLI",
    items: [
      { type: "link", href: "/docs/cli/overview", title: "Overview" },
      { type: "link", href: "/docs/cli/installation", title: "Installation" },
      { type: "link", href: "/docs/cli/capabilities", title: "Capabilities" },
      { type: "link", href: "/docs/cli/shell-mode", title: "Shell Mode" },
      { type: "link", href: "/docs/cli/acp", title: "ACP" },
      { type: "link", href: "/docs/cli/headless-ci", title: "Headless / CI" },
      {
        type: "group",
        id: "cli-reference",
        title: "Reference",
        children: [
          { href: "/docs/cli/reference", title: "Overview" },
          { href: "/docs/cli/reference/commands", title: "Commands" },
          { href: "/docs/cli/reference/configuration", title: "Configuration" },
        ],
      },
    ],
  },
  {
    label: "Teams & Enterprise",
    labelVariant: "mixed",
    items: [
      {
        type: "group",
        id: "teams",
        title: "Teams",
        children: [
          { href: "/docs/teams/overview", title: "Overview" },
          { href: "/docs/teams/members", title: "Members & roles" },
          { href: "/docs/teams/billing", title: "Billing" },
        ],
      },
      {
        type: "group",
        id: "enterprise",
        title: "Enterprise",
        children: [
          { href: "/docs/enterprise/overview", title: "Overview" },
          { href: "/docs/enterprise/security", title: "Security" },
          { href: "/docs/enterprise/compliance", title: "Compliance" },
        ],
      },
    ],
  },
];

function groupKey(sectionLabel: string, groupId: string) {
  return `${sectionLabel}::${groupId}`;
}

function pathMatchesChild(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function DocsSidebarNav() {
  const pathname = usePathname() || "";

  const [open, setOpen] = useState<Record<string, boolean>>(() => {
    const m: Record<string, boolean> = {};
    for (const s of DOCS_NAV) m[s.label] = true;
    return m;
  });

  const [nestedOpen, setNestedOpen] = useState<Record<string, boolean>>(() => {
    const m: Record<string, boolean> = {};
    for (const s of DOCS_NAV) {
      for (const item of s.items) {
        if (item.type === "group") {
          m[groupKey(s.label, item.id)] = true;
        }
      }
    }
    return m;
  });

  useEffect(() => {
    setNestedOpen((prev) => {
      const next = { ...prev };
      for (const s of DOCS_NAV) {
        for (const item of s.items) {
          if (item.type === "group" && item.children.some((c) => pathMatchesChild(pathname, c.href))) {
            next[groupKey(s.label, item.id)] = true;
          }
        }
      }
      return next;
    });
  }, [pathname]);

  const toggle = useCallback((label: string) => {
    setOpen((prev) => ({ ...prev, [label]: !prev[label] }));
  }, []);

  const toggleNested = useCallback((sectionLabel: string, groupId: string) => {
    const k = groupKey(sectionLabel, groupId);
    setNestedOpen((prev) => {
      const isOpen = prev[k] !== false;
      return { ...prev, [k]: !isOpen };
    });
  }, []);

  return (
    <nav className="docs-sidebar-inner" aria-label="Documentation">
      {DOCS_NAV.map((section) => {
        const expanded = open[section.label] !== false;
        const labelClass =
          section.labelVariant === "mixed" ? "docs-nav-label docs-nav-label--mixed" : "docs-nav-label";
        return (
          <div key={section.label} className="docs-nav-section">
            <button
              type="button"
              className="docs-nav-section-head"
              onClick={() => toggle(section.label)}
              aria-expanded={expanded}
              aria-controls={`docs-nav-${section.label.replace(/\s+/g, "-")}`}
            >
              <span className={labelClass}>{section.label}</span>
              <span className={`docs-nav-chevron ${expanded ? "is-open" : ""}`} aria-hidden>
                <ChevronIcon />
              </span>
            </button>
            <div
              id={`docs-nav-${section.label.replace(/\s+/g, "-")}`}
              className={`docs-nav-section-body ${expanded ? "" : "is-collapsed"}`}
              hidden={!expanded}
            >
              {section.items.map((item) => (
                <NavRow
                  key={item.type === "link" ? item.href : `${section.label}-${item.id}`}
                  sectionLabel={section.label}
                  item={item}
                  pathname={pathname}
                  nestedOpen={nestedOpen}
                  onToggleNested={toggleNested}
                />
              ))}
            </div>
          </div>
        );
      })}
    </nav>
  );
}

function NavRow({
  sectionLabel,
  item,
  pathname,
  nestedOpen,
  onToggleNested,
}: {
  sectionLabel: string;
  item: DocsNavItem;
  pathname: string;
  nestedOpen: Record<string, boolean>;
  onToggleNested: (section: string, id: string) => void;
}) {
  if (item.type === "link") {
    const active = pathname === item.href;
    return (
      <Link key={item.href} href={item.href} className={active ? "docs-nav-active" : ""}>
        {item.title}
      </Link>
    );
  }

  const k = groupKey(sectionLabel, item.id);
  const expanded = nestedOpen[k] !== false;
  const childActive = item.children.some((c) => pathMatchesChild(pathname, c.href));

  return (
    <div className="docs-nav-group">
      <button
        type="button"
        className={`docs-nav-group-toggle ${childActive ? "has-active-child" : ""}`}
        onClick={() => onToggleNested(sectionLabel, item.id)}
        aria-expanded={expanded}
        aria-controls={`${k.replace(/[^a-zA-Z0-9]/g, "-")}-nested`}
      >
        <span className="docs-nav-group-title">{item.title}</span>
        <span className={`docs-nav-group-chevron ${expanded ? "is-open" : ""}`} aria-hidden>
          <ChevronIcon />
        </span>
      </button>
      <div
        id={`${k.replace(/[^a-zA-Z0-9]/g, "-")}-nested`}
        className="docs-nav-group-children"
        hidden={!expanded}
      >
        {item.children.map((c) => {
          const active = pathname === c.href;
          return (
            <Link key={c.href} href={c.href} className={active ? "docs-nav-active" : ""}>
              {c.title}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function ChevronIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden>
      <path d="M2.5 3.5L5 6L7.5 3.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}
