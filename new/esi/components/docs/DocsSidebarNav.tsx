"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useState } from "react";

export const DOCS_NAV = [
  {
    label: "Get Started",
    items: [
      { href: "/docs/get-started/welcome", title: "Welcome" },
      { href: "/docs/get-started/quickstart", title: "Quickstart" },
      { href: "/docs/get-started/models-pricing", title: "Models & Pricing" },
      { href: "/docs/get-started/changelog", title: "Changelog" },
    ],
  },
  {
    label: "Agent",
    items: [
      { href: "/docs/agent/overview", title: "Overview" },
      { href: "/docs/agent/planning", title: "Planning" },
      { href: "/docs/agent/prompting", title: "Prompting" },
      { href: "/docs/agent/debugging", title: "Debugging" },
      { href: "/docs/agent/tools", title: "Tools" },
      { href: "/docs/agent/parallel", title: "Parallel Agents" },
      { href: "/docs/agent/security", title: "Security" },
    ],
  },
  {
    label: "Customizing",
    items: [
      { href: "/docs/customizing/plugins", title: "Plugins" },
      { href: "/docs/customizing/rules", title: "Rules" },
      { href: "/docs/customizing/skills", title: "Skills" },
      { href: "/docs/customizing/subagents", title: "Subagents" },
      { href: "/docs/customizing/hooks", title: "Hooks" },
      { href: "/docs/customizing/mcp", title: "MCP" },
    ],
  },
  {
    label: "Cloud Agents",
    items: [
      { href: "/docs/cloud/overview", title: "Overview" },
      { href: "/docs/cloud/setup", title: "Setup" },
      { href: "/docs/cloud/capabilities", title: "Capabilities" },
      { href: "/docs/cloud/bugbot", title: "Bugbot" },
      { href: "/docs/cloud/automations", title: "Automations" },
      { href: "/docs/cloud/best-practices", title: "Best Practices" },
    ],
  },
] as const;

export function DocsSidebarNav() {
  const pathname = usePathname() || "";

  const [open, setOpen] = useState<Record<string, boolean>>(() => {
    const m: Record<string, boolean> = {};
    for (const s of DOCS_NAV) m[s.label] = true;
    return m;
  });

  const toggle = useCallback((label: string) => {
    setOpen((prev) => ({ ...prev, [label]: !prev[label] }));
  }, []);

  return (
    <nav className="docs-sidebar-inner" aria-label="Documentation">
      {DOCS_NAV.map((section) => {
        const expanded = open[section.label] !== false;
        return (
          <div key={section.label} className="docs-nav-section">
            <button
              type="button"
              className="docs-nav-section-head"
              onClick={() => toggle(section.label)}
              aria-expanded={expanded}
              aria-controls={`docs-nav-${section.label.replace(/\s+/g, "-")}`}
            >
              <span className="docs-nav-label">{section.label}</span>
              <span className={`docs-nav-chevron ${expanded ? "is-open" : ""}`} aria-hidden>
                <ChevronIcon />
              </span>
            </button>
            <div
              id={`docs-nav-${section.label.replace(/\s+/g, "-")}`}
              className={`docs-nav-section-body ${expanded ? "" : "is-collapsed"}`}
              hidden={!expanded}
            >
              {section.items.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link key={item.href} href={item.href} className={active ? "docs-nav-active" : ""}>
                    {item.title}
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );
}

function ChevronIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden>
      <path d="M2.5 3.5L5 6L7.5 3.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}
