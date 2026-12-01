"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { InviteFriend } from "@/components/site/InviteFriend";

const ITEMS = [
  { label: "home", href: "/" },
  { label: "sneak peek", href: "/sneak-peek" },
  { label: "becoming doud", href: "/becoming-doud" },
  { label: "doud campus", href: "/joindoudcampus", note: "for students" },
  { label: "doud't click", href: "/doudt-click" },
  { label: "meet doud", href: "/meet-doud", note: "book a time" },
  { label: "join douds", href: "/waitlist" },
] as const;

export function DoudSiteMenu() {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="doud-menu">
      <button
        type="button"
        className="doud-bar__link doud-menu__button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        Menu
      </button>
      {open ? (
        <div className="doud-menu__layer">
          <button
            type="button"
            className="doud-menu__backdrop"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          />
          <div className="doud-menu__panel" id={panelId} role="dialog" aria-label="Menu">
            <div className="doud-menu__top">
              <button type="button" className="doud-menu__close" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
            <nav aria-label="Menu">
              <ul className="doud-menu__list">
                {ITEMS.map((item) => (
                  <li key={item.label}>
                    <Link href={item.href} className="doud-menu__item" onClick={() => setOpen(false)}>
                      <span>{item.label}</span>
                      {"note" in item && item.note ? <small>{item.note}</small> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="doud-menu__phone">
              <Link href="/login" className="doud-bar__link" onClick={() => setOpen(false)}>
                Log in
              </Link>
              <InviteFriend />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
