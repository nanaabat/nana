"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { productPages } from "@/lib/product/product-pages";
import { DOOD_NAME } from "@/lib/ooo/dood";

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
  labelVariant?: "uppercase" | "mixed";
  items: readonly DocsNavItem[];
};

/** Public docs nav Esi product only (no Cursor/GitHub clone sections). */
export const DOCS_NAV: readonly DocsNavSection[] = [
  {
    label: "Get Started",
    items: [
      { type: "link", href: "/docs/get-started/welcome", title: "Welcome" },
      { type: "link", href: "/docs/get-started/quickstart", title: "Quickstart" },
      {
        type: "group",
        id: "models-nav",
        title: "Models",
        children: [
          { href: "/docs/get-started/models-pricing", title: "Overview" },
          { href: "/docs/get-started/models-pricing/echo", title: productPages.echo.name },
          { href: "/docs/get-started/models-pricing/orwrd", title: productPages.orwrd.name },
          { href: "/docs/get-started/models-pricing/inum", title: productPages.inum.name },
        ],
      },
      { type: "link", href: "/changelog", title: "Changelog" },
    ],
  },
  {
    label: "Platform",
    items: [
      { type: "link", href: "/docs/ooo/overview", title: "How Esi remembers" },
      { type: "link", href: "/docs/ooo/infrastructure", title: "Platform" },
      { type: "link", href: "/docs/ooo/vocabulary", title: "Glossary" },
      { type: "link", href: "/docs/api/overview", title: "API" },
    ],
  },
  {
    label: "Desk & connectors",
    items: [
      { type: "link", href: "/download/desktop", title: "Download Desk" },
      { type: "link", href: "/echo", title: `${DOOD_NAME} for Rhino` },
      { type: "link", href: "/studio", title: "Open Studio" },
    ],
  },
  {
    label: "Account",
    items: [
      { type: "link", href: "/pricing", title: "Pricing" },
      { type: "link", href: "/billing", title: "Billing & plan" },
      { type: "link", href: "/enterprise", title: "Enterprise" },
      { type: "link", href: "/docs/help", title: "Help & support" },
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
