import type { Metadata } from "next";
import Link from "next/link";
import installerLicense from "@/lib/legal/installer-license.json";

export const metadata: Metadata = {
  title: "License Agreement (installer) | Esi",
  description: "License shown in the Esi Desktop Windows installer and on the web.",
};

export default function InstallerAgreementPage() {
  const data = installerLicense as {
    productName: string;
    company: string;
    intro: string;
    termsLine: string;
    sections: { title: string; body: string }[];
    copyright: string;
  };

  return (
    <article className="esi-legal-article">
      <header className="esi-careers-role__header">
        <p className="esi-legal-index__eyebrow">Esi Desktop · Windows</p>
        <h1 className="esi-careers-role__title">License Agreement</h1>
        <p className="esi-careers-role__meta">
          Please read the following important information before continuing. This text is aligned with the license page
          in the Esi Desktop Setup wizard (NSIS). The installer also shows which CPU architecture (
          <strong>x64</strong>, <strong>ia32</strong>, or <strong>arm64</strong>) the downloaded file is built for.
        </p>
      </header>

      <div className="esi-beta-program__booked esi-legal-article__intro">
        <p>{data.intro}</p>
        <p>{data.termsLine}</p>
        <p>
          Full links: <Link href="/legal/terms">Terms of Service</Link> ·{" "}
          <Link href="/legal/privacy">Privacy Policy</Link>.
        </p>
      </div>

      <div className="esi-careers-role__prose">
        {data.sections.map((section) => (
          <section key={section.title}>
            <h2>{section.title}</h2>
            <p className="esi-legal-article__prewrap">{section.body}</p>
          </section>
        ))}
      </div>

      <p className="esi-legal-article__copyright">{data.copyright}</p>

      <div className="esi-legal-article__callout">
        <h2>What the installer does (shortcuts &amp; PATH)</h2>
        <p>
          Setup creates <strong>Start menu</strong> and <strong>desktop</strong> shortcuts so you can open Esi from
          Windows Search and the taskbar. It can add the install folder to your <strong>user PATH</strong> so typing{" "}
          <code>Esi</code> in a new terminal works after a restart. You can uninstall or change this from Windows
          Settings.
        </p>
      </div>

      <footer className="esi-careers-role__footer">
        <Link href="/download/desktop" className="esi-changelog-index__link">
          Download Esi Desktop
        </Link>
        {" · "}
        <Link href="/legal" className="esi-changelog-index__link">
          All legal pages
          <span aria-hidden> →</span>
        </Link>
      </footer>
    </article>
  );
}
