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
  /** Show a short caption under the icon (Time Machine toolbar). */
  showLabel?: boolean;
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
  showLabel = false,
  onMouseEnter,
  onFocus,
  onPointerDown,
}: VaultIconButtonProps) {
  const className =
    `esi-vault-icon-btn${showLabel ? " esi-vault-icon-btn--caption" : ""}${active ? " is-active" : ""}`;
  const tip = title ?? label;
  const intent = { onMouseEnter, onFocus, onPointerDown };

  const body = (
    <>
      <span className="esi-vault-icon-btn__glyph" aria-hidden>
        {icon}
      </span>
      {showLabel ? (
        <span className="esi-vault-icon-btn__caption">{label}</span>
      ) : (
        <span className="sr-only">{label}</span>
      )}
    </>
  );

  if (href && !disabled) {
    return (
      <Link href={href} className={className} aria-label={label} title={tip} {...intent}>
        {body}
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
      {body}
    </button>
  );
}
