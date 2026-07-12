"use client";

import { useEffect, useState } from "react";

export function TestStationDoneClient({ token }: { token: string }) {
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [message, setMessage] = useState("Marking your testing block done…");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("This link is missing a token. Open the button from your email.");
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/beta/test-done", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ t: token }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          marked?: number;
          message?: string;
        };
        if (cancelled) return;
        if (!res.ok || !data.ok) {
          setStatus("error");
          setMessage(data.message || "Could not mark done.");
          return;
        }
        setStatus("ok");
        setMessage(
          data.marked && data.marked > 1
            ? `Marked ${data.marked} testing blocks done. Thank you.`
            : "Marked done. Your testing-station slot will show as complete.",
        );
      } catch {
        if (!cancelled) {
          setStatus("error");
          setMessage("Network error. Try again in a moment.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "2rem",
        background: "#0c0c0c",
        color: "#f2f2f2",
        fontFamily: "Georgia, 'Times New Roman', serif",
      }}
    >
      <div style={{ maxWidth: 420, textAlign: "center" }}>
        <p
          style={{
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            fontSize: 12,
            color: "#9a9a9a",
            marginBottom: 12,
          }}
        >
          Esi · Testing station
        </p>
        <h1 style={{ fontSize: "1.6rem", margin: "0 0 12px", fontWeight: 500 }}>
          {status === "loading"
            ? "Saving…"
            : status === "ok"
              ? "Done"
              : "Couldn’t mark done"}
        </h1>
        <p style={{ margin: 0, color: "#cfcfcf", lineHeight: 1.5 }}>{message}</p>
      </div>
    </main>
  );
}
