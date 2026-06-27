"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { WorkspaceModeSwitch } from "@/components/layout/WorkspaceModeSwitch";

type WorkspaceHeaderProps = {
  eyebrow?: string;
  title: string;
  primaryAction?: { label: string; href: string };
  secondaryAction?: { label: string; href: string };
};

export function WorkspaceHeader({
  eyebrow,
  title,
  primaryAction,
  secondaryAction,
}: WorkspaceHeaderProps) {
  const pathname = usePathname() ?? "";
  const showMode = pathname === "/dashboard" || pathname === "/studio";

  return (
    <header className="esi-workspace__header" role="banner">
      <div className="esi-workspace__header-left">
        {eyebrow ? <p className="esi-workspace__header-eyebrow">{eyebrow}</p> : null}
        <h1 className="esi-workspace__header-title">{title}</h1>
      </div>

      {showMode ? (
        <div className="esi-workspace__header-center">
          <WorkspaceModeSwitch />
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
