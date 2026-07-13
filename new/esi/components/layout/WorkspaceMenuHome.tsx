"use client";

import Link from "next/link";

const APPS = [
  { href: "/studio", label: "Chronicle", blurb: "Time machine for your design work." },
  { href: "/projects", label: "Vault", blurb: "Linked project vaults and archives." },
  { href: "/dashboard", label: "Portfolio", blurb: "Your public chronicle feed." },
  { href: "/echo", label: "OOO models", blurb: "Echo and CAD connect." },
] as const;

/** Shown with the flat main rail after Back from a product folder. */
export function WorkspaceMenuHome() {
  return (
    <div className="esi-workspace-menu">
      <p className="esi-workspace-menu__lede">
        Open a product from the rail, or pick one below.
      </p>
      <ul className="esi-workspace-menu__list">
        {APPS.map((app) => (
          <li key={app.href}>
            <Link href={app.href} className="esi-workspace-menu__row">
              <span className="esi-workspace-menu__row-title">{app.label}</span>
              <span className="esi-workspace-menu__row-blurb">{app.blurb}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
