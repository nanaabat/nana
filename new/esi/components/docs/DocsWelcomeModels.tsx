import Link from "next/link";
import { productPages } from "@/lib/product/product-pages";

const MODELS = [
  {
    name: productPages.echo.name,
    sub: "Past → present",
    role: productPages.echo.subhead,
    href: "/docs/get-started/models-pricing/echo",
  },
  {
    name: productPages.orwrd.name,
    sub: "Present → future",
    role: productPages.orwrd.subhead,
    href: "/docs/get-started/models-pricing/orwrd",
  },
  {
    name: productPages.inum.name,
    sub: "CAD multiverse",
    role: productPages.inum.subhead,
    href: "/docs/get-started/models-pricing/inum",
  },
  {
    name: productPages.mist.name,
    sub: "Collaboration",
    role: productPages.mist.subhead,
    href: "/product/mist",
  },
] as const;

export function DocsWelcomeModels() {
  return (
    <>
      <h2 className="docs-welcome-section-title docs-welcome-h2-rule" id="models">
        Models
      </h2>
      <p className="docs-prose docs-welcome-models-intro">
        Esi ships product models for memory, lineage, CAD multiverse, and collaboration, not chat LLMs.{" "}
        <Link href="/docs/get-started/models-pricing" className="docs-inline-link">
          See {productPages.echo.name}, {productPages.orwrd.name}, {productPages.inum.name}, and{" "}
          {productPages.mist.name}
        </Link>
        .
      </p>

      <div className="docs-table-wrap docs-welcome-models-table-wrap">
        <table className="docs-table docs-welcome-models-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>What it does</th>
            </tr>
          </thead>
          <tbody>
            {MODELS.map((m) => (
              <tr key={m.name}>
                <td>
                  <div className="docs-welcome-model-name">
                    <span className="docs-welcome-model-dot docs-welcome-model-dot--accent" aria-hidden />
                    <span>
                      <Link href={m.href} className="docs-inline-link">
                        {m.name}
                      </Link>
                      <span className="docs-welcome-model-sub">{m.sub}</span>
                    </span>
                  </div>
                </td>
                <td>{m.role}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
