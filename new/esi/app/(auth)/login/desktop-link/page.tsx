import Link from "next/link";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { LoginShell } from "@/components/auth/LoginShell";
import { DesktopLinkConfirm } from "@/components/auth/DesktopLinkConfirm";
import { getCurrentUser } from "@/lib/auth/session";
import { normalizeDesktopExchangeKeyHash } from "@/lib/desktop/exchange-key-hash";
import { hasPendingDesktopExchange } from "@/lib/desktop/pending-exchange";

type Props = {
  searchParams: Promise<{ exchange_key_hash?: string }>;
};

export default async function DesktopLinkPage({ searchParams }: Props) {
  const params = await searchParams;
  const raw = params.exchange_key_hash ?? "";
  const hash = raw ? normalizeDesktopExchangeKeyHash(raw) : "";
  const user = await getCurrentUser();

  if (!user) {
    redirect(
      hash
        ? `/login?desktop_exchange_key_hash=${encodeURIComponent(hash)}`
        : "/login",
    );
  }

  const pending = hash ? await hasPendingDesktopExchange(hash) : false;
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
  cookieStore.set("esi_desktop_exchange_key_hash", hash, {
    path: "/",
    maxAge: 30 * 60,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
  });

  return (
    <div className="esi-auth-page">
      <LoginShell>
        <h1 className="esi-auth__title">Link Esi Desktop?</h1>
        <p className="esi-auth__legal">
          Signed in as {user.email}. Do not continue if someone else sent you this link — confirming
          gives that Desktop app access to your Esi session.
        </p>
        <DesktopLinkConfirm exchangeKeyHash={hash} userEmail={user.email ?? ""} />
        <p className="esi-auth__legal">
          <Link href="/studio">Cancel</Link>
        </p>
      </LoginShell>
    </div>
  );
}
