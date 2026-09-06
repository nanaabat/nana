"use client";

import { useCallback, useState } from "react";
import {
  Ii1ForkActionIcon,
  Ii1HeartIcon,
  Ii1ShareIcon,
} from "@/components/feed/Ii1ActionIcons";
import { softRailCount } from "@/lib/social/ii1-engagement-rail";

function TraceIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 19c3.5-1.2 5.2-4.2 6.2-7.2.7-2.1 2.2-3.8 4.3-4.3 1.6-.4 3.2.1 4.5 1"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
      />
      <path
        d="M15.2 6.2 19.5 5l-.8 4.4"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="9.2" cy="14.2" r="1.15" fill="currentColor" />
    </svg>
  );
}

type Props = {
  projectId: string;
  loved: boolean;
  loves: number;
  traces: number;
  forks: number;
  shares: number;
  onLoveChange?: (next: { loved: boolean; loves: number }) => void;
  onTrace?: () => void;
  onFork?: () => void;
  shareUrl?: string;
};

/**
 * Vault engagement rail: Trace, Love (red pop), Fork, Share.
 */
export function VaultEngagementRail({
  projectId,
  loved: lovedProp,
  loves: lovesProp,
  traces,
  forks,
  shares: sharesProp,
  onLoveChange,
  onTrace,
  onFork,
  shareUrl,
}: Props) {
  const [loved, setLoved] = useState(lovedProp);
  const [loves, setLoves] = useState(lovesProp);
  const [shares, setShares] = useState(sharesProp);
  const [lovePop, setLovePop] = useState(false);
  const [busy, setBusy] = useState(false);

  const loveLabel = softRailCount(loves);
  const traceLabel = softRailCount(traces);
  const forkLabel = softRailCount(forks);
  const shareLabel = softRailCount(shares);

  const toggleLove = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    const prevLoved = loved;
    const prevLoves = loves;
    const nextLoved = !loved;
    const nextLoves = Math.max(0, loves + (nextLoved ? 1 : -1));
    setLoved(nextLoved);
    setLoves(nextLoves);
    if (nextLoved) {
      setLovePop(true);
      window.setTimeout(() => setLovePop(false), 700);
    }
    onLoveChange?.({ loved: nextLoved, loves: nextLoves });
    try {
      const res = await fetch(`/api/projects/${projectId}/star`, { method: "POST" });
      if (!res.ok) throw new Error("love failed");
      const data = (await res.json()) as { starred?: boolean; star_count?: number };
      const starred = Boolean(data.starred);
      const count = Number(data.star_count ?? nextLoves);
      setLoved(starred);
      setLoves(count);
      onLoveChange?.({ loved: starred, loves: count });
    } catch {
      setLoved(prevLoved);
      setLoves(prevLoves);
      onLoveChange?.({ loved: prevLoved, loves: prevLoves });
    } finally {
      setBusy(false);
    }
  }, [busy, loved, loves, onLoveChange, projectId]);

  const share = useCallback(async () => {
    const url =
      shareUrl ||
      (typeof window !== "undefined"
        ? `${window.location.origin}/projects/${projectId}`
        : `/projects/${projectId}`);
    try {
      if (navigator.share) {
        await navigator.share({ url, title: "Vault" });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
    } catch {
      /* user cancelled share */
    }
    try {
      const res = await fetch(`/api/projects/${projectId}/share`, { method: "POST" });
      if (res.ok) {
        const data = (await res.json()) as { share_count?: number };
        if (typeof data.share_count === "number") setShares(data.share_count);
        else setShares((n) => n + 1);
      } else {
        setShares((n) => n + 1);
      }
    } catch {
      setShares((n) => n + 1);
    }
  }, [projectId, shareUrl]);

  return (
    <div className="esi-vault-rail">
      {lovePop ? (
        <span className="esi-vault-rail__love-pop" aria-hidden>
          <Ii1HeartIcon filled />
        </span>
      ) : null}
      <div className="esi-vault-rail__actions">
        <span className="esi-vault-rail__pair">
          <button
            type="button"
            className="esi-vault-rail__btn"
            aria-label="Trace"
            title="Trace"
            onClick={onTrace}
          >
            <TraceIcon />
          </button>
          {traceLabel ? <span className="esi-vault-rail__count">{traceLabel}</span> : null}
        </span>
        <span className="esi-vault-rail__pair">
          <button
            type="button"
            className={`esi-vault-rail__btn esi-vault-rail__btn--love${loved ? " is-on" : ""}`}
            aria-pressed={loved}
            aria-label="Love"
            title="Love"
            onClick={() => void toggleLove()}
            disabled={busy}
          >
            <Ii1HeartIcon filled={loved} />
          </button>
          {loveLabel ? <span className="esi-vault-rail__count">{loveLabel}</span> : null}
        </span>
        <span className="esi-vault-rail__pair">
          <button
            type="button"
            className="esi-vault-rail__btn"
            aria-label="Fork"
            title="Fork"
            onClick={onFork}
          >
            <Ii1ForkActionIcon />
          </button>
          {forkLabel ? <span className="esi-vault-rail__count">{forkLabel}</span> : null}
        </span>
        <span className="esi-vault-rail__pair">
          <button
            type="button"
            className="esi-vault-rail__btn"
            aria-label="Share"
            title="Share"
            onClick={() => void share()}
          >
            <Ii1ShareIcon />
          </button>
          {shareLabel ? <span className="esi-vault-rail__count">{shareLabel}</span> : null}
        </span>
      </div>
    </div>
  );
}
