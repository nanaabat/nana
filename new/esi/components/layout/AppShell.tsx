import { WorkspaceHeader } from "./WorkspaceHeader";
import { WorkspaceRail } from "./WorkspaceRail";

interface AppShellProps {
  children: React.ReactNode;
  eyebrow?: string;
  pageTitle: string;
  primaryAction?: { label: string; href: string };
  secondaryAction?: { label: string; href: string };
  userDisplayName: string;
  userEmail: string;
  planLabel: string;
}

export function AppShell({
  children,
  eyebrow,
  pageTitle,
  primaryAction,
  secondaryAction,
  userDisplayName,
  userEmail,
  planLabel,
}: AppShellProps) {
  return (
    <div className="esi-workspace">
      <div className="esi-workspace__ambient" aria-hidden />
      <WorkspaceRail
        userName={userDisplayName}
        userEmail={userEmail}
        planLabel={planLabel}
      />
      <div className="esi-workspace__main">
        <WorkspaceHeader
          eyebrow={eyebrow}
          title={pageTitle}
          primaryAction={primaryAction}
          secondaryAction={secondaryAction}
        />
        <main className="esi-workspace__content" role="main">
          <div className="esi-workspace__canvas">{children}</div>
        </main>
      </div>
    </div>
  );
}
