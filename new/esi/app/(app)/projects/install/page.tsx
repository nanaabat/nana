import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Install esi",
  description: "Install esi on iPhone or Android: Add to Home Screen for the Vault app.",
  robots: { index: false, follow: false },
};

/** How to install the Vault (esi) PWA. II.I keeps its own Install II.I guide. */
export default function VaultInstallPage() {
  return (
    <main className="esi-vault-install-page">
      <h1>Install esi</h1>
      <p>Vaultverse is the esi app for Vault. Add it to your Home Screen for a native feel.</p>
      <section>
        <h2>iPhone</h2>
        <ol>
          <li>Open vault.tryesi.com in Safari.</li>
          <li>Tap Share.</li>
          <li>Tap Add to Home Screen.</li>
          <li>Confirm the name <strong>esi</strong>.</li>
        </ol>
        <p>Install copy: Install esi on this iPhone.</p>
      </section>
      <section>
        <h2>Android</h2>
        <ol>
          <li>Open vault.tryesi.com in Chrome.</li>
          <li>Tap the browser menu.</li>
          <li>Tap Install app or Add to Home Screen.</li>
        </ol>
        <p>Install copy: Install esi on this Android.</p>
      </section>
      <p>
        <Link href="/projects?tab=verse">Back to Vault</Link>
      </p>
    </main>
  );
}
