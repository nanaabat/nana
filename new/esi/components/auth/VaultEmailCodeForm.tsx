"use client";

import { useState } from "react";
import Link from "next/link";
import { VAULT_HOME_PATH } from "@/lib/auth/vault-entry";

export function VaultEmailCodeForm({ variant = "login", authNext = VAULT_HOME_PATH }: {
  variant?: "login" | "signup"; authNext?: string;
}) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const signup = variant === "signup";

  async function submit(action: "send" | "verify") {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/vault-code", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, email, code, intent: variant, acceptedTerms, next: authNext }),
      });
      const result = await response.json().catch(() => null) as { error?: string; ok?: boolean; next?: string } | null;
      if (!response.ok || !result?.ok) {
        setError(result?.error || "Could not continue. Please try again.");
        return;
      }
      if (action === "send") {
        setSent(true);
        setCode("");
      } else {
        // Full navigation reads the HttpOnly session just set in this installed app.
        window.location.replace(result.next || VAULT_HOME_PATH);
      }
    } catch {
      setError("Could not connect. Check your connection and try again.");
    } finally { setBusy(false); }
  }

  return (
    <div className="esi-auth__form">
      <p>Sign in here with an email code. Your Vault stays in this app.</p>
      {error && <p role="alert" className="esi-auth__error">{error}</p>}
      <form className="esi-auth__email" onSubmit={event => { event.preventDefault(); void submit(sent ? "verify" : "send"); }}>
        <label htmlFor="vault-email">Email address</label>
        <input id="vault-email" className="esi-auth__input" type="email" autoComplete="email"
          value={email} onChange={event => setEmail(event.target.value)} required disabled={busy || sent} />
        {signup && !sent && <label className="esi-auth__legal-check">
          <input type="checkbox" checked={acceptedTerms} onChange={event => setAcceptedTerms(event.target.checked)} required disabled={busy} />
          <span>I accept the <Link href="/legal/terms">Terms</Link> and <Link href="/legal/privacy">Privacy Policy</Link>.</span>
        </label>}
        {sent && <>
          <p role="status">If this email can sign in, a code is on its way. Read it in Mail, then return to this Vault app to enter it.</p>
          <label htmlFor="vault-code">Email code</label>
          <input id="vault-code" className="esi-auth__input" type="text" inputMode="numeric" autoComplete="one-time-code"
            pattern="[0-9]{6,10}" minLength={6} maxLength={10} value={code}
            onChange={event => setCode(event.target.value.replace(/\D/g, ""))} required disabled={busy} autoFocus />
        </>}
        <button className="esi-auth__submit" type="submit" disabled={busy || !email.trim() || (signup && !acceptedTerms)}>
          {busy ? "Working…" : sent ? "Verify and open Vault" : "Send sign-in code"}
        </button>
      </form>
      {sent && <div>
        <button type="button" disabled={busy} onClick={() => void submit("send")}>Send a new code</button>{" "}
        <button type="button" disabled={busy} onClick={() => { setSent(false); setCode(""); setError(null); }}>Use another email</button>
      </div>}
      <p>{signup ? "Already have an account?" : "New to Vault?"}{" "}
        <Link href={"/vault-login?" + new URLSearchParams({ intent: signup ? "login" : "signup", next: authNext })}>
          {signup ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </div>
  );
}
