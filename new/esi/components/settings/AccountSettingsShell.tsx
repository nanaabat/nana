import type { ReactNode } from "react";

type AccountSettingsShellProps = {
  /** Pane title (General, Plan & usage, Desktop). */
  title: string;
  /** Short supporting line under the title. */
  description: string;
  /** Optional kicker above the title (defaults to Account). */
  kicker?: string;
  className?: string;
  children: ReactNode;
};

/**
 * Desk-aligned settings pane chrome for dashboard /account/* pages.
 * Outer nav stays DashboardRail; this is the main canvas head + body.
 */
export function AccountSettingsShell({
  title,
  description,
  kicker = "Account",
  className,
  children,
}: AccountSettingsShellProps) {
  return (
    <div className={className ? `esi-account-settings ${className}` : "esi-account-settings"}>
      <header className="esi-account-settings__head">
        <p className="esi-account-settings__kicker">{kicker}</p>
        <h1 className="esi-account-settings__title">Settings</h1>
        <p className="esi-account-settings__desc">{description}</p>
      </header>
      <section className="esi-account-settings__pane" aria-labelledby="esi-account-settings-pane-title">
        <h2 id="esi-account-settings-pane-title" className="esi-account-settings__pane-title">
          {title}
        </h2>
        <div className="esi-account-settings__body">{children}</div>
      </section>
    </div>
  );
}
