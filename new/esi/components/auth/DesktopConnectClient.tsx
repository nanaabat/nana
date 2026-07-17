"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Phase = "confirm" | "linking" | "done" | "cancelled" | "error";

/**
 * Confirm the signed-in web email, then finalize desktop auth.
 * Cookie is set by proxy on /desktop/connect; this only POSTs finalize.
 */
export function DesktopConnectClient({
  exchangeKeyHash,
  userEmail,
}: {
  exchangeKeyHash: string;
  userEmail: string;
}) {
  const [phase, setPhase] = useState<Phase>("confirm");
  const [error, setError] = useState<string | null>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    if (phase !== "confirm" || startedRef.current) return;
    const t = window.setTimeout(() => {
      if (!startedRef.current) void runFinalize();
    }, 2500);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  async function runFinalize() {
    if (startedRef.current && phase === "linking") return;
    startedRef.current = true;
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
        startedRef.current = false;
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
      startedRef.current = false;
    }
  }

  function cancel() {
    startedRef.current = true;
    setPhase("cancelled");
  }

  if (phase === "done") {
    if (typeof window !== "undefined") {
      window.setTimeout(() => {
        try {
          window.location.href = "/api/desktop/auth/finalize?done=1";
        } catch {
          try {
            window.location.href = "esi://auth/complete";
          } catch {
            /* ignore */
          }
        }
      }, 200);
    }
    return (
      <p className="esi-auth__legal" style={{ marginTop: "1.25rem" }}>
        All set! Feel free to return to Esi Desktop.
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
        Is this you? <strong>{userEmail}</strong>
      </p>
      <p className="esi-auth__legal" style={{ marginTop: "0.5rem" }}>
        Confirm to link this computer. Connecting automatically in a moment…
      </p>
      <button type="button" className="esi-auth__submit" style={{ marginTop: "1rem" }} onClick={() => void runFinalize()}>
        Yes, this is me
      </button>
      <button type="button" className="esi-auth__submit" style={{ marginTop: "0.75rem", marginLeft: "0.5rem" }} onClick={cancel}>
        Cancel
      </button>
    </div>
  );
}
