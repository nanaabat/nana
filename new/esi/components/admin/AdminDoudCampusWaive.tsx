"use client";

import { useState } from "react";
import styles from "./AdminDoudCampusGroups.module.css";

export function AdminDoudCampusWaive() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function waive() {
    const to = email.trim();
    if (!to || busy) return;
    if (
      !confirm(
        `Waive the first month for ${to}? Checkout charges $0 today, then the plan they pick.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/admin/doud-campus/waive", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: to }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) throw new Error(data.message || data.error || "Could not waive the first month");
      setStatus(data.message || "First month waived. Checkout is $0 today.");
      setEmail("");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not waive the first month");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.desk} aria-labelledby="doud-waive-title">
      <h3 id="doud-waive-title">Waive first month</h3>
      <p>
        The first month is $0. They still pick Monthly, 3 months, or Yearly and save a card. That plan
        price starts after 30 days.
      </p>
      <form
        className={styles.row}
        onSubmit={(event) => {
          event.preventDefault();
          void waive();
        }}
      >
        <label>
          <span className="sr-only">Student email</span>
          <input
            type="email"
            value={email}
            autoComplete="off"
            placeholder="School or Google email"
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <button type="submit" disabled={busy || !email.trim()}>
          {busy ? "Waiving…" : "Waive first month"}
        </button>
      </form>
      {status ? <p className={styles.status}>{status}</p> : null}
    </section>
  );
}
