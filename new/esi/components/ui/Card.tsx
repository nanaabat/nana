import type { HTMLAttributes } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export function Card({ className = "", children, ...props }: CardProps) {
  return (
    <div
      className={`rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-4 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
