import Link from "next/link";
import { BetaSignupForm } from "@/components/billing/BetaSignupForm";
import { getCurrentUser } from "@/lib/auth/session";

type BetaPageProps = {
  searchParams: Promise<{ code?: string; checkout?: string }>;
};

export default async function BetaPage({ searchParams }: BetaPageProps) {
  const params = await searchParams;
  const user = await getCurrentUser();
  const initialCode = params.code ?? "";

  return (
    <div className="esi-beta-page mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-2xl font-semibold text-[var(--esi-text)]">Esi Beta — Early access</h1>
      <p className="mt-2 text-[var(--esi-text-muted)]">
        Design history for Rhino: travel your model&apos;s timeline and land on any moment.{" "}
        <strong>$20/month</strong> · invite code required · cancel anytime.
      </p>
      <p className="mt-4 text-sm text-[var(--esi-text-muted)]">
        This is a beta — features evolve and we need your feedback. Revenue supports hosting and
        development. By continuing you agree to our{" "}
        <Link href="/legal/terms">Terms</Link> and{" "}
        <Link href="/legal/privacy">Privacy Policy</Link>.
      </p>

      {params.checkout === "canceled" && (
        <p className="mt-4 text-sm text-amber-700">Checkout canceled — you can try again below.</p>
      )}

      <div className="mt-8">
        <BetaSignupForm initialCode={initialCode} isLoggedIn={Boolean(user)} />
      </div>
    </div>
  );
}
