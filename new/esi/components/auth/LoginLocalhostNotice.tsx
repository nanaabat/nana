"use client";

import { useEffect, useState } from "react";

/**
 * Shown on /login during local dev when Google OAuth may bounce to production
 * unless Supabase allows http://localhost:3000/auth/callback.
 */
export function LoginLocalhostNotice() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const host = window.location.hostname;
    setShow(host === "localhost" || host === "127.0.0.1");
  }, []);

  if (!show) return null;

  const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

  return (
    <div className="esi-auth__localhost-notice" role="note">
      <p className="esi-auth__localhost-notice-title">Local dev sign-in</p>
      <p>
        If Google sends you to <strong>esi-main.vercel.app</strong> instead of staying on localhost,
        add this in Supabase → <strong>Authentication → URL Configuration → Redirect URLs</strong>:
      </p>
      <code className="esi-auth__code">{origin}/auth/callback</code>
      <p className="esi-auth__localhost-notice-hint">
        For admin, use <strong>http://localhost:3000/login?next=/admin</strong> and prefer{" "}
        <strong>magic link</strong> until redirect URLs are saved. Use{" "}
        <code>localhost</code> only — not <code>127.0.0.1</code>.
      </p>
    </div>
  );
}
