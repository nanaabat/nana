"use client";

import { useRouter } from "next/navigation";

export type WorkspaceSectionTab = {
  href: string;
  label: string;
  active: boolean;
};

type WorkspaceSectionTabsProps = {
  tabs: WorkspaceSectionTab[];
  ariaLabel: string;
};

export function WorkspaceSectionTabs({ tabs, ariaLabel }: WorkspaceSectionTabsProps) {
  const router = useRouter();

  return (
    <div className="esi-workspace__mode" role="tablist" aria-label={ariaLabel}>
      {tabs.map((tab) => (
        <button
          key={tab.href}
          type="button"
          role="tab"
          aria-selected={tab.active}
          className={`esi-workspace__mode-btn${tab.active ? " is-active" : ""}`}
          onClick={() => {
            if (!tab.active) router.push(tab.href);
          }}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
