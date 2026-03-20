interface TopBarProps {
  title: string;
  /** Optional: e.g. ⌘K for command palette */
  actionLabel?: string;
  onAction?: () => void;
  /** Optional: user avatar / menu area */
  rightSlot?: React.ReactNode;
}

export function TopBar({
  title,
  actionLabel,
  onAction,
  rightSlot,
}: TopBarProps) {
  return (
    <header
      className="esi-topbar flex h-14 items-center justify-between border-b border-[var(--esi-border)] bg-[var(--esi-surface)] px-6"
      role="banner"
    >
      <h1 className="esi-topbar__title text-lg font-semibold text-[var(--esi-text)]">
        {title}
      </h1>
      <div className="esi-topbar__actions flex items-center gap-3">
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="esi-topbar__action rounded border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-3 py-1.5 text-sm text-[var(--esi-text-muted)] hover:text-[var(--esi-text)]"
          >
            {actionLabel}
          </button>
        )}
        {rightSlot}
      </div>
    </header>
  );
}
