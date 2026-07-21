import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { EchoSealsPageClient } from "@/components/echo/EchoSealsPageClient";
import "@/app/signup-chronicle.css";

export default async function EchoSealsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/echo/seals");

  return (
    <Suspense
      fallback={
        <div className="esi-echo-page mx-auto max-w-3xl py-6">
          <section className="esi-echo-card" aria-label="Echo Seals">
            <p className="esi-echo-card__body">Loading seals…</p>
          </section>
        </div>
      }
    >
      <EchoSealsPageClient />
    </Suspense>
  );
}
