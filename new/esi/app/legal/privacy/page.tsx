import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy | Esi",
  description: "Privacy Policy for Esi.",
};

export default function PrivacyPage() {
  return (
    <article className="esi-legal-article">
      <header className="esi-careers-role__header">
        <h1 className="esi-careers-role__title">Privacy Policy</h1>
        <p className="esi-beta-program__alert">
          <strong>Beta product.</strong> Last updated July 2, 2026. Replace with counsel-approved
          policy before a wide production launch.
        </p>
      </header>

      <div className="esi-careers-role__prose">
        <p>
          This Privacy Policy describes how Aba, Inc (&quot;we&quot;) handles information when you use Esi websites and
          applications (including Esi Desktop). It should be read together with our{" "}
          <Link href="/legal/terms">Terms of Service</Link>.
        </p>
        <p>
          <strong>Echo &amp; Rhino.</strong> If you use Echo, we process model timeline metadata, connection events,
          and account tokens needed to link Rhino to your Esi project. The plugin does not send raw mesh bytes to
          analytics endpoints by default.
        </p>
        <p>
          <strong>When you cancel.</strong> We stop new Echo sync and cloud access tied to your subscription. Data
          already stored may be retained per your plan and our Terms; see{" "}
          <Link href="/legal/terms#subscription">Subscription &amp; cancellation</Link>.
        </p>
        <p>
          <strong>Retention &amp; security.</strong> We use reasonable safeguards appropriate to the service;
          retention depends on product settings and backend configuration.
        </p>
        <p>
          <strong>Changes.</strong> We may update this policy; the &quot;last updated&quot; date should be maintained
          on your production site.
        </p>
      </div>

      <footer className="esi-careers-role__footer">
        <Link href="/legal/installer-agreement" className="esi-changelog-index__link">
          Installer license
        </Link>
        {" · "}
        <Link href="/legal" className="esi-changelog-index__link">
          Legal home
          <span aria-hidden> →</span>
        </Link>
      </footer>
    </article>
  );
}
