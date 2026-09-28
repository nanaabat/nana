"use client";

import { useState } from "react";
import Link from "next/link";
import { ProductSetupDownloadCard } from "@/components/cad/ProductSetupDownloadCard";

export function DoudCampusPayButton({ paid = false }: { paid?: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function pay() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/doud-campus/checkout", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || typeof data.url !== "string") {
        setError(typeof data.error === "string" ? data.error : "Could not start payment.");
        setBusy(false);
        return;
      }
      window.location.assign(data.url);
    } catch {
      setError("Could not start payment.");
      setBusy(false);
    }
  }

  if (paid) {
    return (
      <div className="esi-doud-campus__pay">
        <ProductSetupDownloadCard product="ooo" hosts="all" quietOnly />
      </div>
    );
  }

  return (
    <div className="esi-doud-campus__pay">
      <button type="button" className="esi-doud-campus__doud" onClick={() => void pay()} disabled={busy}>
        {busy ? "Opening payment..." : "Doud"}
      </button>
      <p className="esi-doud-campus__hint">
        Paid student plan. The payment screen shows the monthly price, that it renews until you cancel,
        and how to cancel.
      </p>
      {error ? (
        <p className="esi-doud-campus__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function DoudCampusMissing({ email }: { email: string }) {
  return (
    <main className="esi-doud-campus">
      <h1 className="esi-doud-campus__title">Welcome to the Doud</h1>
      <p className="esi-doud-campus__lede">
        {email.endsWith(".edu")
          ? "Finish Join Campus with this .edu email before your dashboard opens."
          : "Student Beta access needs the .edu Google account you used on Join Campus."}
      </p>
      <p>
        <Link href="/joindoudcampus">Go to Join Campus</Link>
      </p>
    </main>
  );
}
