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
    <article className="space-y-8">
      <header className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--esi-text-muted)]">
          Esi Desktop · Windows
        </p>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">License Agreement</h1>
        <p className="text-sm text-[var(--esi-text-muted)]">
          Please read the following important information before continuing. This text is aligned with the license page in
          the Esi Desktop Setup wizard (NSIS). The installer also shows which CPU architecture (
          <strong className="text-[var(--esi-text)]">x64</strong>, <strong className="text-[var(--esi-text)]">ia32</strong>
          , or <strong className="text-[var(--esi-text)]">arm64</strong>) the downloaded file is built for.
        </p>
      </header>

      <section className="space-y-3 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-6 text-sm leading-relaxed">
        <p className="text-[var(--esi-text)]">{data.intro}</p>
        <p className="text-[var(--esi-text-muted)]">{data.termsLine}</p>
        <p className="text-[var(--esi-text-muted)]">
          Full links:{" "}
          <Link href="/legal/terms" className="font-medium text-[var(--esi-accent)] underline underline-offset-2">
            Terms of Service
          </Link>
          {" · "}
          <Link href="/legal/privacy" className="font-medium text-[var(--esi-accent)] underline underline-offset-2">
            Privacy Policy
          </Link>
          .
        </p>
      </section>

      <div className="space-y-8">
        {data.sections.map((section) => (
          <section key={section.title} className="space-y-2">
            <h2 className="text-lg font-semibold text-[var(--esi-text)]">{section.title}</h2>
            <p className="text-sm leading-relaxed text-[var(--esi-text-muted)] whitespace-pre-wrap">{section.body}</p>
          </section>
        ))}
      </div>

      <p className="border-t border-[var(--esi-border)] pt-6 text-xs text-[var(--esi-text-muted)]">{data.copyright}</p>

      <section className="rounded-xl border border-dashed border-[var(--esi-border)] bg-[var(--esi-bg)] p-5 text-sm text-[var(--esi-text-muted)]">
        <h2 className="font-semibold text-[var(--esi-text)]">What the installer does (shortcuts &amp; PATH)</h2>
        <p className="mt-2">
          Setup creates <strong className="text-[var(--esi-text)]">Start menu</strong> and{" "}
          <strong className="text-[var(--esi-text)]">desktop</strong> shortcuts so you can open Esi from Windows Search
          and the taskbar. It can add the install folder to your <strong className="text-[var(--esi-text)]">user PATH</strong>{" "}
          so typing <code className="rounded bg-[var(--esi-surface)] px-1">Esi</code> in a new terminal works after a
          restart. You can uninstall or change this from Windows Settings.
        </p>
      </section>

      <p className="text-xs text-[var(--esi-text-muted)]">
        <Link href="/download/desktop" className="underline hover:text-[var(--esi-text)]">
          Download Esi Desktop
        </Link>
        {" · "}
        <Link href="/legal" className="underline hover:text-[var(--esi-text)]">
          All legal pages
        </Link>
      </p>
    </article>
  );
}
