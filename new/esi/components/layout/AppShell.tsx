import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

interface AppShellProps {
  children: React.ReactNode;
  /** Page title shown in top bar */
  pageTitle: string;
  /** Optional top bar action (e.g. "⌘K Create commit") */
  topBarActionLabel?: string;
  onTopBarAction?: () => void;
  /** Mock user/plan for Phase 1; replace with lib/auth when wired */
  userDisplayName: string;
  userEmail: string;
  planLabel: string;
  /** Optional right slot (avatar, menu) */
  topBarRightSlot?: React.ReactNode;
}

export function AppShell({
  children,
  pageTitle,
  topBarActionLabel,
  onTopBarAction,
  userDisplayName,
  userEmail,
  planLabel,
  topBarRightSlot,
}: AppShellProps) {
  return (
    <div className="esi-app-shell flex h-screen overflow-hidden bg-[var(--esi-bg)]">
      <Sidebar
        userName={userDisplayName}
        userEmail={userEmail}
        planLabel={planLabel}
      />
      <div className="esi-app-shell__main flex flex-1 flex-col overflow-hidden">
        <TopBar
          title={pageTitle}
          actionLabel={topBarActionLabel}
          onAction={onTopBarAction}
          rightSlot={topBarRightSlot}
        />
        <main
          className="esi-app-shell__content flex-1 overflow-auto p-6"
          role="main"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
