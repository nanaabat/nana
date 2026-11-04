"use client";

import { useState } from "react";
import { readApiJson } from "@/lib/api/read-api-json";

/** Open list. The page does not ask anyone to pick a future tier first. */
const OPEN_WAITLIST_TIER = "pro";

export function WaitlistJoin() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier: OPEN_WAITLIST_TIER, email: email.trim() }),
      });
      const parsed = await readApiJson(res);
      if (!parsed.ok) {
        setError(parsed.error);
        return;
      }
      setDone(true);
    } catch {
      setError("Could not join the list. Try again.");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <p className="esi-gotyou__joined" role="status">
        You&apos;re on the list. We&apos;ll email you when it opens.
      </p>
    );
  }

  return (
    <form className="esi-gotyou__join" onSubmit={submit} aria-label="Join the waitlist">
      <p className="esi-gotyou__join-label" id="waitlist-join-label">
        Get on the list
      </p>
      <div className="esi-gotyou__join-row">
        <label className="esi-gotyou__email">
          <span className="sr-only">Email</span>
          <input
            type="email"
            name="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@studio.com"
            autoComplete="email"
            required
            aria-labelledby="waitlist-join-label"
            className="esi-gotyou__input"
          />
        </label>
        <button type="submit" className="esi-gotyou__submit" disabled={loading}>
          {loading ? "Joining..." : "Join"}
        </button>
      </div>
      {error ? (
        <p className="esi-gotyou__error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
