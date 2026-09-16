import { Suspense } from "react";
import { Ii1WelcomeAuth } from "@/components/auth/Ii1WelcomeAuth";
import { readRememberedIi1Handle } from "@/lib/auth/ii1-handle-cookie";
import { readReturningVisitor } from "@/lib/auth/auth-entry";
import "@/app/esi-phone-auth.css";

/** Same accounts and username-first authentication as II.I, on the phone's host. */
export async function EsiPhoneAuth({
  initialTab,
  authNext,
}: {
  initialTab: "signin" | "signup";
  authNext: string;
}) {
  const [rememberedHandle, returning] = await Promise.all([
    readRememberedIi1Handle(),
    readReturningVisitor(),
  ]);
  return (
    <main className="esi-auth-page esi-phone-auth">
      <section className="esi-phone-auth__panel" aria-label="esi account">
        <header className="esi-phone-auth__intro">
          <span className="esi-phone-auth__wordmark">esi</span>
          <h1>Welcome to esi</h1>
          <p>Your work. Your people. One place.</p>
        </header>
        <Suspense fallback={<p role="status">Loading sign-in…</p>}>
          <Ii1WelcomeAuth
            accountName="esi"
            rememberedHandle={rememberedHandle}
            returning={returning}
            initialTab={initialTab}
            authNext={authNext}
          />
        </Suspense>
      </section>
    </main>
  );
}
