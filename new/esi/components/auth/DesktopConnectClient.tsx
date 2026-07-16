"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Phase = "countdown" | "linking" | "done" | "cancelled" | "error";

/**
 * After Desk opens /desktop/connect and the user already has a web session,
 * auto-finalize with a short cancel window (avoids email retype; still interruptible).
 */
export function DesktopConnectClient({
  exchangeKeyHash,
  userEmail,
}: {
  exchangeKeyHash: string;
  userEmail: string;
}) {
  const [phase, setPhase] = useState<Phase>("countdown");
  const [secondsLeft, setSecondsLeft] = useState(2);
  const [error, setError] = useState<string | null>(null);
  const cancelledRef = useRef(false);
  const startedRef = useRef(false);

  useEffect(() => {
    if (phase !== "countdown") return;
    if (secondsLeft <= 0) return;
    const t = window.setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [phase, secondsLeft]);

  useEffect(() => {
    if (phase !== "countdown" || secondsLeft > 0 || startedRef.current) return;
    if (cancelledRef.current) return;
    startedRef.current = true;
    void runFinalize();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once when countdown hits 0
  }, [phase, secondsLeft]);

  async function runFinalize() {
    setPhase("linking");
    setError(null);
    try {
      const res = await fetch("/api/desktop/auth/finalize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ exchange_key_hash: exchangeKeyHash }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error || "Could not link Desktop. Try again from the app.");
        setPhase("error");
        return;
      }
      setPhase("done");
      window.setTimeout(() => {
        try {
          window.close();
        } catch {
          /* ignore */
        }
      }, 800);
    } catch {
      setError("Network error. Try again.");
      setPhase("error");
    }
  }

  function cancel() {
    cancelledRef.current = true;
    setPhase("cancelled");
  }

  if (phase === "done") {
    return (
      <p className="esi-auth__legal" style={{ marginTop: "1.25rem" }}>
        You are connected. You can close this tab and return to Esi Desktop.
      </p>
    );
  }

  if (phase === "cancelled") {
    return (
      <div style={{ marginTop: "1.25rem" }}>
        <p className="esi-auth__legal">Connection cancelled. Start again from Esi Desktop if needed.</p>
        <p className="esi-auth__legal">
          <Link href="/studio">Back to Studio</Link>
        </p>
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div style={{ marginTop: "1.25rem" }}>
        <p role="alert" className="esi-auth__legal" style={{ color: "var(--esi-error, #c44)" }}>
          {error}
        </p>
        <button type="button" className="esi-auth__submit" onClick={() => void runFinalize()}>
          Try again
        </button>
        <p className="esi-auth__legal" style={{ marginTop: "0.75rem" }}>
          <Link href="/studio">Cancel</Link>
        </p>
      </div>
    );
  }

  if (phase === "linking") {
    return (
      <p className="esi-auth__legal" style={{ marginTop: "1.25rem" }}>
        Linking Desktop as {userEmail}…
      </p>
    );
  }

  return (
    <div style={{ marginTop: "1.25rem" }}>
      <p className="esi-auth__legal">
        Signed in as {userEmail}. Connecting this computer to Esi Desktop in {secondsLeft}s…
      </p>
      <p className="esi-auth__legal" style={{ marginTop: "0.5rem" }}>
        Cancel if you did not start this from Desktop on a machine you control.
      </p>
      <button type="button" className="esi-auth__submit" style={{ marginTop: "1rem" }} onClick={cancel}>
        Cancel
      </button>
    </div>
  );
}
