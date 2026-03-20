import type { HTMLAttributes } from "react";

type BadgeVariant = "default" | "accent" | "muted";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  children: React.ReactNode;
}

const variantClasses: Record<BadgeVariant, string> = {
  default:
    "bg-[var(--esi-surface-elevated)] text-[var(--esi-text)] border border-[var(--esi-border)]",
  accent: "bg-[var(--esi-surface-elevated)] text-[var(--esi-text)] border border-[var(--esi-border)]",
  muted: "bg-[var(--esi-surface)] text-[var(--esi-text-muted)]",
};

export function Badge({
  variant = "default",
  className = "",
  children,
  ...props
}: BadgeProps) {
  const base = "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium";
  return (
    <span
      className={`${base} ${variantClasses[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
