import type { ButtonHTMLAttributes } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  children: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "border border-[var(--esi-border)] bg-[var(--esi-accent)] text-[var(--esi-on-accent)] hover:bg-[var(--esi-accent-hover)] focus:ring-2 focus:ring-[var(--esi-border)] focus:ring-offset-2 focus:ring-offset-[var(--esi-bg)]",
  secondary:
    "bg-[var(--esi-surface)] text-[var(--esi-text)] border border-[var(--esi-border)] hover:bg-[var(--esi-surface-elevated)]",
  ghost:
    "text-[var(--esi-text)] hover:bg-[var(--esi-surface)]",
};

export function Button({
  variant = "primary",
  className = "",
  children,
  ...props
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition disabled:opacity-50 disabled:pointer-events-none";
  return (
    <button
      className={`${base} ${variantClasses[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
