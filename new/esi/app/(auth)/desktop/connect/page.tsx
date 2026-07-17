import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginShell } from "@/components/auth/LoginShell";
import { DesktopConnectClient } from "@/components/auth/DesktopConnectClient";
import { getCurrentUser } from "@/lib/auth/session";
import { normalizeDesktopExchangeKeyHash } from "@/lib/desktop/exchange-key-hash";
import { hasPendingDesktopExchange } from "@/lib/desktop/pending-exchange";

type Props = {
  searchParams: Promise<{
    desktop_exchange_key_hash?: string;
    exchange_key_hash?: string;
    desktop_device_id?: string;
  }>;
};

/**
 * Desktop connect handoff. Cookie is set in proxy.ts (not here): Server Components
 * cannot mutate cookies during render in production.
 */
export default async function DesktopConnectPage({ searchParams }: Props) {
  const params = await searchParams;
  const raw = params.desktop_exchange_key_hash || params.exchange_key_hash || "";
  const hash = raw ? normalizeDesktopExchangeKeyHash(raw) : "";
  const user = await getCurrentUser();

  if (!hash) {
    return (
      <div className="esi-auth-page">
        <LoginShell>
          <h1 className="esi-auth__title">Desktop connect</h1>
          <p className="esi-auth__legal">
            Missing handoff code. Start sign-in again from Esi Desktop.
          </p>
          <p className="esi-auth__legal">
            <Link href="/login">Sign in on the web</Link>
          </p>
        </LoginShell>
      </div>
    );
  }

  let pending = false;
  try {
    pending = await hasPendingDesktopExchange(hash);
  } catch {
    pending = false;
  }

  if (!pending) {
    return (
      <div className="esi-auth-page">
        <LoginShell>
          <h1 className="esi-auth__title">Desktop link expired</h1>
          <p className="esi-auth__legal">
            This desktop sign-in request is missing or expired. Start again from Esi Desktop.
            If this keeps happening on esi-test, apply the desktop_auth_requests migration on that
            Supabase project.
          </p>
          <p className="esi-auth__legal">
            <Link href="/studio">Back to Studio</Link>
          </p>
        </LoginShell>
      </div>
    );
  }

  if (!user) {
    redirect(
      `/login?desktop_exchange_key_hash=${encodeURIComponent(hash)}&next=${encodeURIComponent(
        `/desktop/connect?desktop_exchange_key_hash=${encodeURIComponent(hash)}`,
      )}`,
    );
  }

  return (
    <div className="esi-auth-page">
      <LoginShell>
        <h1 className="esi-auth__title">Connect Desktop</h1>
        <p className="esi-auth__legal">
          Is this you? Confirm to link <strong>{user.email}</strong> to Esi Desktop on this computer.
        </p>
        <DesktopConnectClient exchangeKeyHash={hash} userEmail={user.email ?? ""} />
      </LoginShell>
    </div>
  );
}
