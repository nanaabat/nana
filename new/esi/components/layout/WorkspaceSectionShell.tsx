import Link from "next/link";

export type WorkspaceSectionRailItem = {
  href: string;
  label: string;
  hint?: string;
  badge?: string;
  active?: boolean;
};

export type WorkspaceSectionRailGroup = {
  label: string;
  items: WorkspaceSectionRailItem[];
};

type WorkspaceSectionShellProps = {
  groups: WorkspaceSectionRailGroup[];
  children: React.ReactNode;
  ariaLabel?: string;
};

export function WorkspaceSectionShell({
  groups,
  children,
  ariaLabel = "Section",
}: WorkspaceSectionShellProps) {
  return (
    <div className="esi-section-shell">
      <nav className="esi-section-shell__rail" aria-label={ariaLabel}>
        {groups.map((group, index) => (
          <div key={group.label}>
            <p
              className={`esi-section-shell__rail-label${
                index > 0 ? " esi-section-shell__rail-label--spaced" : ""
              }`}
            >
              {group.label}
            </p>
            <ul className="esi-section-shell__rail-list">
              {group.items.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`esi-section-shell__rail-item${item.active ? " is-active" : ""}`}
                    aria-current={item.active ? "page" : undefined}
                  >
                    <span className="esi-section-shell__rail-copy">
                      <span className="esi-section-shell__rail-title">{item.label}</span>
                      {item.hint ? (
                        <span className="esi-section-shell__rail-hint">{item.hint}</span>
                      ) : null}
                    </span>
                    {item.badge ? (
                      <span className="esi-section-shell__rail-badge">{item.badge}</span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <section className="esi-section-shell__main">{children}</section>
    </div>
  );
}
