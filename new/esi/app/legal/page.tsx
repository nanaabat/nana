import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL_NAV } from "@/lib/legal/legal-nav";

export const metadata: Metadata = {
  title: "Legal | Doud",
  description: "Privacy and terms for Doud.",
};

const LEGAL_DOCS = [
  {
    href: "/legal/privacy",
    title: "Privacy",
    meta: "How we handle data when you use Doud",
  },
  {
    href: "/legal/terms",
    title: "Terms",
    meta: "The rules for using Doud",
  },
] as const;

export default function LegalIndexPage() {
  return (
    <div className="esi-legal-index">
      <header className="esi-careers-role__header">
        <p className="esi-legal-index__eyebrow">Documents</p>
        <h1 className="esi-careers-role__title">Legal</h1>
        <p className="esi-careers-role__meta">
          Privacy and terms for Doud.
        </p>
      </header>

      <section className="esi-careers-roles" aria-labelledby="legal-docs-heading">
        <div className="esi-careers-roles__toolbar">
          <h2 id="legal-docs-heading" className="esi-careers-roles__title">
            All documents
          </h2>
        </div>

        <ul className="esi-careers-roles__list">
          {LEGAL_DOCS.map((doc) => (
            <li key={doc.href}>
              <Link href={doc.href} className="esi-careers-role-row">
                <span className="esi-careers-role-row__copy">
                  <span className="esi-careers-role-row__title">{doc.title}</span>
                  <span className="esi-careers-role-row__meta">{doc.meta}</span>
                </span>
                <span className="esi-careers-role-row__apply">
                  Read
                  <span aria-hidden> →</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <p className="esi-careers-roles__count" aria-live="polite">
          {LEGAL_DOCS.length} documents
        </p>
      </section>

      <footer className="esi-legal-index__foot">
        <p className="esi-legal-index__nav-hint">
          Privacy and terms are the public legal pages.
        </p>
      </footer>
    </div>
  );
}
