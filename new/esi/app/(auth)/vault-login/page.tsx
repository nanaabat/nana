import { redirect } from "next/navigation";
import { EsiPhoneAuth } from "@/components/auth/EsiPhoneAuth";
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
  return <EsiPhoneAuth initialTab={signup ? "signup" : "signin"} authNext={next} />;
}
