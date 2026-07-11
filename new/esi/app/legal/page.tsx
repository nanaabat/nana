import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL_NAV } from "@/lib/legal/legal-nav";

export const metadata: Metadata = {
  title: "Legal | Esi",
  description: "License agreement, terms of service, and privacy policy for Esi.",
};

const LEGAL_DOCS = [
  {
    href: "/legal/installer-agreement",
    title: "License Agreement (installer)",
    meta: "Windows Setup wizard · Esi Desktop",
  },
  {
    href: "/legal/terms",
    title: "Terms of Service",
    meta: "Subscriptions, Echo, cancellation, beta disclaimers",
  },
  {
    href: "/legal/beta-agreement",
    title: "Beta Program Agreement",
    meta: "Confidentiality, trade secrets, IP, and beta participation",
  },
  {
    href: "/legal/head-lead-agreement",
    title: "Head Beta Lead Agreement",
    meta: "Contractor terms, referral pay, confidentiality for Head Leads",
  },
  {
    href: "/legal/usage-limits",
    title: "Usage limits",
    meta: "Beta plans, Echo requirements, fair use",
  },
  {
    href: "/legal/privacy",
    title: "Privacy Policy",
    meta: "How we handle data when you use Esi",
  },
  {
    href: "/echo",
    title: "Echo for Rhino (product)",
    meta: "Install Echo, authorize your PC, connect Rhino",
  },
] as const;

export default function LegalIndexPage() {
  return (
    <div className="esi-legal-index">
      <header className="esi-careers-role__header">
        <p className="esi-legal-index__eyebrow">Documents</p>
        <h1 className="esi-careers-role__title">Legal</h1>
        <p className="esi-careers-role__meta">
          Documents for the Esi web app and Esi Desktop (Windows installer).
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
        <p>
          Desktop download:{" "}
          <Link href="/download/desktop" className="esi-changelog-index__link">
            /download/desktop
          </Link>
          {" · "}
          Echo setup:{" "}
          <Link href="/echo" className="esi-changelog-index__link">
            /echo
          </Link>
        </p>
        <p className="esi-legal-index__nav-hint">
          {LEGAL_NAV.length} pages in the legal hub use the sidebar on any document.
        </p>
      </footer>
    </div>
  );
}
