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
  /** Intent warm (hover / focus / pointer) for Instant Moments open. */
  onMouseEnter?: () => void;
  onFocus?: () => void;
  onPointerDown?: () => void;
};

export function VaultIconButton({
  label,
  icon,
  onClick,
  href,
  disabled,
  active,
  title,
  onMouseEnter,
  onFocus,
  onPointerDown,
}: VaultIconButtonProps) {
  const className = `esi-vault-icon-btn${active ? " is-active" : ""}`;
  const tip = title ?? label;
  const intent = { onMouseEnter, onFocus, onPointerDown };

  if (href && !disabled) {
    return (
      <Link href={href} className={className} aria-label={label} title={tip} {...intent}>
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
      {...intent}
    >
      {icon}
      <span className="sr-only">{label}</span>
    </button>
  );
}
