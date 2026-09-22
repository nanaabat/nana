"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";

export type VaultOverflowItem =
  | {
      kind: "button";
      id: string;
      label: string;
      onClick: () => void;
      danger?: boolean;
      disabled?: boolean;
    }
  | {
      kind: "link";
      id: string;
      label: string;
      href: string;
    }
  | { kind: "sep"; id: string };

type Props = {
  label?: string;
  items: VaultOverflowItem[];
  footer?: ReactNode;
};

/** Cursor-style three-dot overflow for vault actions (Delete, link, invite). */
export function VaultOverflowMenu({ label = "Vault options", items, footer }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (items.length === 0 && !footer) return null;

  return (
    <div className={`esi-vault-overflow${open ? " is-open" : ""}`} ref={rootRef}>
      <button
        type="button"
        className="esi-vault-overflow__trigger"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
      >
        <span aria-hidden>···</span>
      </button>
      {open ? (
        <div id={menuId} className="esi-vault-overflow__menu" role="menu">
          {items.map((item) => {
            if (item.kind === "sep") {
              return <hr key={item.id} className="esi-vault-overflow__sep" />;
            }
            if (item.kind === "link") {
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  role="menuitem"
                  className="esi-vault-overflow__item"
                  onClick={() => setOpen(false)}
                >
                  {item.label}
                </Link>
              );
            }
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                className={`esi-vault-overflow__item${item.danger ? " is-danger" : ""}`}
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false);
                  item.onClick();
                }}
              >
                {item.label}
              </button>
            );
          })}
          {footer ? <div className="esi-vault-overflow__footer">{footer}</div> : null}
        </div>
      ) : null}
    </div>
  );
}
