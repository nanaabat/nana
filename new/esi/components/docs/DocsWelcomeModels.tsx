import Link from "next/link";

const MODELS: { name: string; sub: string; role: string; href: string }[] = [
  {
    name: "Echo",
    sub: "Rhino history",
    role: "Records moment-by-moment model history while you work in Rhino — same timeline on the web.",
    href: "/docs/get-started/models-pricing/echo",
  },
  {
    name: "Orwrd",
    sub: "Lineage",
    role: "Branch without starting over — inherit, rejoin the trunk, or fork with license and attribution.",
    href: "/docs/get-started/models-pricing/orwrd",
  },
  {
    name: "Tinum",
    sub: "Time machine",
    role: "Every save on the Chronicle. Scrub backward, commit forward, restore without losing direction.",
    href: "/docs/get-started/models-pricing/tinum",
  },
];

export function DocsWelcomeModels() {
  return (
    <>
      <h2 className="docs-welcome-section-title docs-welcome-h2-rule" id="models">
        Models
      </h2>
      <p className="docs-prose docs-welcome-models-intro">
        Esi ships three product models. They are vault and timeline systems — not chat LLMs.{" "}
        <Link href="/docs/get-started/models-pricing" className="docs-inline-link">
          See Echo, Orwrd, and Tinum in full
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
