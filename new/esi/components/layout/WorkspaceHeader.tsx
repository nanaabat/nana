"use client";

import Link from "next/link";
import {
  WorkspaceSectionTabs,
  type WorkspaceSectionTab,
} from "@/components/layout/WorkspaceSectionTabs";

type WorkspaceHeaderProps = {
  eyebrow?: string;
  title: string;
  primaryAction?: { label: string; href: string };
  secondaryAction?: { label: string; href: string };
  tabs?: WorkspaceSectionTab[];
  tabsLabel?: string;
  hidden?: boolean;
};

export function WorkspaceHeader({
  eyebrow,
  title,
  primaryAction,
  secondaryAction,
  tabs,
  tabsLabel = "Section",
  hidden = false,
}: WorkspaceHeaderProps) {
  if (hidden) return null;

  return (
    <header className="esi-workspace__header" role="banner">
      <div className="esi-workspace__header-left">
        {eyebrow ? <p className="esi-workspace__header-eyebrow">{eyebrow}</p> : null}
        <h1 className="esi-workspace__header-title">{title}</h1>
      </div>

      {tabs && tabs.length > 0 ? (
        <div className="esi-workspace__header-center">
          <WorkspaceSectionTabs tabs={tabs} ariaLabel={tabsLabel} />
        </div>
      ) : null}

      <div className="esi-workspace__header-actions">
        {secondaryAction ? (
          <Link href={secondaryAction.href} className="esi-workspace__cta">
            {secondaryAction.label}
          </Link>
        ) : null}
        {primaryAction ? (
          <Link href={primaryAction.href} className="esi-workspace__cta esi-workspace__cta--primary">
            {primaryAction.label}
          </Link>
        ) : null}
      </div>
    </header>
  );
}
