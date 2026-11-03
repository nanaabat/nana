"use client";

import Link from "next/link";
import { ESI_DESK } from "@/lib/copy/brand";
import { productPages } from "@/lib/product/product-pages";
import { DOOD_NAME } from "@/lib/ooo/dood";

const ROWS = [
  {
    name: productPages.echo.name,
    sub: "Past → present",
    role: "Capture moments, branch & merge, land any checkpoint",
    href: "/docs/get-started/models-pricing/echo",
  },
  {
    name: productPages.orwrd.name,
    sub: "Present → future",
    role: "Inherit, suggestions, rejoin, or fork with license",
    href: "/docs/get-started/models-pricing/orwrd",
  },
  {
    name: productPages.inum.name,
    sub: "CAD multiverse",
    role: "Move CAD files across tools without manual export",
    href: "/docs/get-started/models-pricing/inum",
  },
  {
    name: productPages.mist.name,
    sub: "Collaboration",
    role: "Work on the same file, live on one vault",
    href: "/product/mist",
  },
] as const;

export function DocsModelsPricingModelTable() {
  return (
    <>
      <p className="docs-prose docs-pricing-note">
        Product models on one vault. Plans and limits:{" "}
        <Link href="/pricing" className="docs-inline-link">
          Pricing
        </Link>
        . Surfaces include Studio, {ESI_DESK}, and {DOOD_NAME} for Rhino.
      </p>
      <div className="docs-table-wrap">
        <table className="docs-table docs-pricing-model-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Focus</th>
              <th>Role</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.name}>
                <td>
                  <div className="docs-welcome-model-name">
                    <span className="docs-welcome-model-dot docs-welcome-model-dot--accent" aria-hidden />
                    <span>
                      <Link href={r.href} className="docs-inline-link">
                        {r.name}
                      </Link>
                    </span>
                  </div>
                </td>
                <td>
                  <span className="docs-welcome-model-sub" style={{ display: "inline", margin: 0 }}>
                    {r.sub}
                  </span>
                </td>
                <td>{r.role}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
