"use client";

import { useState } from "react";
import { readApiJson } from "@/lib/api/read-api-json";
import {
  formatWaitlistDisplayPosition,
  waitlistDisplayNumberFromPayload,
} from "@/lib/waitlist/display-position";
import { normalizeWaitlistRef } from "@/lib/waitlist/referral";

/** Open list. The page does not ask anyone to pick a future tier first. */
const OPEN_WAITLIST_TIER = "pro";

function shownShareUrl(shareUrl: string, shareBase?: string): string {
  if (!shareBase) return shareUrl;
  try {
    const ref = new URL(shareUrl).searchParams.get("ref");
    return ref ? `${shareBase}?ref=${encodeURIComponent(ref)}` : shareBase;
  } catch {
    return shareBase;
  }
}

type Joined = {
  position: number;
  shareUrl: string;
};

export function WaitlistJoin({
  referralCode,
  label = "join douds",
  shareBase,
}: {
  referralCode?: string | null;
  label?: string;
  /** When set, the share link stays on this page instead of the default waitlist URL. */
  shareBase?: string;
}) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<Joined | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ref = normalizeWaitlistRef(referralCode);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tier: OPEN_WAITLIST_TIER,
          email: email.trim(),
          ...(ref ? { ref } : {}),
        }),
      });
      const parsed = await readApiJson(res);
      if (!parsed.ok) {
        setError(parsed.error);
        return;
      }
      const position = waitlistDisplayNumberFromPayload(parsed.data);
      const shareUrl = typeof parsed.data.share_url === "string" ? parsed.data.share_url : "";
      if (position == null || !shareUrl) {
        setError("Could not join the list. Try again.");
        return;
      }
      setDone({ position, shareUrl });
    } catch {
      setError("Could not join the list. Try again.");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="esi-gotyou__joined-block" role="status">
        <p className="esi-gotyou__joined">
          You&apos;re #{formatWaitlistDisplayPosition(done.position)}. Invite 3 friends to skip the line.
        </p>
        <a className="esi-gotyou__share" href={shownShareUrl(done.shareUrl, shareBase)}>
          {shownShareUrl(done.shareUrl, shareBase)}
        </a>
      </div>
    );
  }

  return (
    <form className="esi-gotyou__join" onSubmit={submit} aria-label="Join the waitlist">
      <p className="esi-gotyou__join-label" id="waitlist-join-label">
        {label}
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
