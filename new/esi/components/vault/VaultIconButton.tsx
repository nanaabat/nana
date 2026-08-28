"use client";

import Link from "next/link";
import type { ReactNode } from "react";

type VaultIconButtonProps = {
  label: string;
  icon: ReactNode;
  onClick?: () => void;
  href?: string;
  disabled?: boolean;
  active?: boolean;
  title?: string;
};

export function VaultIconButton({
  label,
  icon,
  onClick,
  href,
  disabled,
  active,
  title,
}: VaultIconButtonProps) {
  const className = `esi-vault-icon-btn${active ? " is-active" : ""}`;
  const tip = title ?? label;

  if (href && !disabled) {
    return (
      <Link href={href} className={className} aria-label={label} title={tip}>
        {icon}
        <span className="sr-only">{label}</span>
      </Link>
    );
  }

  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      title={tip}
      disabled={disabled}
      onClick={onClick}
    >
      {icon}
      <span className="sr-only">{label}</span>
    </button>
  );
}
