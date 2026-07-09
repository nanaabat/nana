"use client";

import Link from "next/link";

const ROWS: { name: string; sub: string; role: string; href: string }[] = [
  {
    name: "Echo",
    sub: "Rhino · Studio · Desk",
    role: "Moment-by-moment Rhino history on one Chronicle",
    href: "/docs/get-started/models-pricing/echo",
  },
  {
    name: "Orwrd",
    sub: "Inherit · Rejoin · Fork",
    role: "Branch lineage without starting over",
    href: "/docs/get-started/models-pricing/orwrd",
  },
  {
    name: "Tinum",
    sub: "Studio dial",
    role: "Scrub, compare, and restore any save",
    href: "/docs/get-started/models-pricing/tinum",
  },
];

export function DocsModelsPricingModelTable() {
  return (
    <>
      <p className="docs-prose docs-pricing-note">
        These are Esi&apos;s three product models. Plans and vault limits appear in{" "}
        <Link href="/billing" className="docs-inline-link">
          Billing &amp; Plan
        </Link>
        ; product pages have setup and workflows.
      </p>
      <div className="docs-table-wrap">
        <table className="docs-table docs-pricing-model-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Surfaces</th>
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
