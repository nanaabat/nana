"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { productNavLinks } from "@/lib/nav/site-nav";

type Props = {
  variant: "desktop" | "drawer";
  onNavigate?: () => void;
};

/**
 * Product flyout — trigger matches Pricing / Resources;
 * hover (desktop) or expand (drawer) reveals ECHO, ORWRD, TINUM, ENTERPRISE.
 */
export function SiteNavProductMenu({ variant, onNavigate }: Props) {
  const menuId = useId();
  const [open, setOpen] = useState(false);

  if (variant === "drawer") {
    return (
      <li className="esi-landing__header-item esi-landing__header-item--product-drawer">
        <span className="esi-landing__header-link esi-landing__header-link--group">Product</span>
        <ul className="esi-landing__header-product-sub">
          {productNavLinks.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="esi-landing__header-link esi-landing__header-link--product-sub"
                onClick={onNavigate}
              >
                <span>{link.label}</span>
                <span className="esi-landing__header-product-sub-blurb">{link.blurb}</span>
              </Link>
            </li>
          ))}
        </ul>
      </li>
    );
  }

  return (
    <li
      className={`esi-landing__header-item esi-landing__header-item--dropdown${open ? " is-open" : ""}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        className="esi-landing__header-dropdown-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onFocus={() => setOpen(true)}
        onBlur={(e) => {
          if (!e.currentTarget.parentElement?.contains(e.relatedTarget as Node | null)) {
            setOpen(false);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        Product
      </button>
      <ul id={menuId} className="esi-landing__header-dropdown" role="menu">
        {productNavLinks.map((link) => (
          <li key={link.href} role="none">
            <Link
              href={link.href}
              className="esi-landing__header-dropdown-link esi-landing__header-dropdown-link--product"
              role="menuitem"
              tabIndex={open ? 0 : -1}
              onClick={() => {
                setOpen(false);
                onNavigate?.();
              }}
            >
              <span>{link.label}</span>
              <span className="esi-landing__header-dropdown-blurb">{link.blurb}</span>
            </Link>
          </li>
        ))}
      </ul>
    </li>
  );
}
