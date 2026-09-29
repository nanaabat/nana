"use client";

import Link from "next/link";
import { useWorkspaceProducts } from "@/components/layout/WorkspaceProductsContext";
import { DOUDS_LOUNGE_PATH } from "@/lib/workspace/nav";

const BASE = [
  { href: "/studio", label: "Chronicle", blurb: "Time machine for your design work." },
  { href: "/projects", label: "Vault", blurb: "Linked project vaults and archives." },
  { href: "/dashboard", label: "II.I", blurb: "Your public chronicle feed." },
] as const;

const DOOD = {
  href: "/dood",
  label: "Doud",
  blurb: "CAD install for Rhino, Revit, and Illustrator.",
} as const;

const CAMPUS = {
  href: "/doudcampus",
  label: "Doud Campus",
  blurb: "Hey, doud.",
} as const;

const LOUNGE = {
  href: DOUDS_LOUNGE_PATH,
  label: "Douds Lounge",
  blurb: "Campus chains. Photos are welcome.",
} as const;

const DESK = {
  href: "/desk",
  label: "Desk",
  blurb: "Companion app on this PC.",
} as const;

const MODELS = {
  href: "/echo",
  label: "Models",
  blurb: "Echo.",
} as const;

const DASH = {
  href: "/activity",
  label: "Dashboard",
  blurb: "Overview, usage, billing, settings.",
} as const;

/** Shown with the flat main rail after Back from a product folder. */
export function WorkspaceMenuHome() {
  const { showDood } = useWorkspaceProducts();
  const apps = [...BASE, ...(showDood ? [DOOD, CAMPUS, LOUNGE] : []), DESK, MODELS, DASH];

  return (
    <div className="esi-workspace-menu">
      <p className="esi-workspace-menu__lede">Pick a product below.</p>
      <ul className="esi-workspace-menu__list">
        {apps.map((app) => (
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
