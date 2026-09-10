import { redirect } from "next/navigation";
import { VaultEmailCodeForm } from "@/components/auth/VaultEmailCodeForm";
import { getCurrentUser } from "@/lib/auth/session";
import { sanitizeLoginNext } from "@/lib/auth/login-next-path";
import { VAULT_HOME_PATH } from "@/lib/auth/vault-entry";

export default async function VaultLoginPage({ searchParams }: {
  searchParams: Promise<{ next?: string; intent?: string }>;
}) {
  const params = await searchParams;
  const next = sanitizeLoginNext(params.next) ?? VAULT_HOME_PATH;
  if (await getCurrentUser()) redirect(next);
  const signup = params.intent === "signup";
  return <main className="esi-auth-page">
    <section className="esi-auth__form" aria-label="Vault account">
      <h1>{signup ? "Create your Vault account" : "Sign in to Vault"}</h1>
      <VaultEmailCodeForm variant={signup ? "signup" : "login"} authNext={next} />
    </section>
  </main>;
}
