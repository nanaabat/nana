import type { InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export function Input({
  label,
  error,
  className = "",
  id,
  ...props
}: InputProps) {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, "-");
  const base =
    "w-full rounded-lg border bg-[var(--esi-surface)] px-3 py-2 text-[var(--esi-text)] placeholder:text-[var(--esi-text-muted)] focus:border-[#5a5a5a] focus:outline-none focus:ring-1 focus:ring-[#5a5a5a]";
  const borderClass = error
    ? "border-[var(--esi-error)]"
    : "border-[var(--esi-border)]";

  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label htmlFor={inputId} className="text-sm text-[var(--esi-text-muted)]">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`${base} ${borderClass} ${className}`}
        {...props}
      />
      {error && (
        <span className="text-xs text-[var(--esi-error)]">{error}</span>
      )}
    </div>
  );
}
