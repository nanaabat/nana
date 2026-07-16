import Link from "next/link";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { LoginShell } from "@/components/auth/LoginShell";
import { DesktopConnectClient } from "@/components/auth/DesktopConnectClient";
import { getCurrentUser } from "@/lib/auth/session";
import {
  DESKTOP_EXCHANGE_COOKIE,
  desktopExchangeCookieOptions,
  isDesktopExchangeCookieSecure,
} from "@/lib/desktop/exchange-cookie";
import { normalizeDesktopExchangeKeyHash } from "@/lib/desktop/exchange-key-hash";
import { hasPendingDesktopExchange } from "@/lib/desktop/pending-exchange";
import { env } from "@/config/env";

type Props = {
  searchParams: Promise<{
    desktop_exchange_key_hash?: string;
    exchange_key_hash?: string;
    desktop_device_id?: string;
  }>;
};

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

  const pending = await hasPendingDesktopExchange(hash);
  if (!pending) {
    return (
      <div className="esi-auth-page">
        <LoginShell>
          <h1 className="esi-auth__title">Desktop link expired</h1>
          <p className="esi-auth__legal">
            This desktop sign-in request is missing or expired. Start again from Esi Desktop.
          </p>
          <p className="esi-auth__legal">
            <Link href="/studio">Back to Studio</Link>
          </p>
        </LoginShell>
      </div>
    );
  }

  const cookieStore = await cookies();
  cookieStore.set(
    DESKTOP_EXCHANGE_COOKIE,
    hash,
    desktopExchangeCookieOptions(isDesktopExchangeCookieSecure(env.NEXT_PUBLIC_APP_URL)),
  );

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
          Linking your Esi session to the Desktop app that opened this page.
        </p>
        <DesktopConnectClient exchangeKeyHash={hash} userEmail={user.email ?? ""} />
      </LoginShell>
    </div>
  );
}
