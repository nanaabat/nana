"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LandingTimeMachine } from "@/components/landing-aba/LandingTimeMachine";
import { BracketButton, BracketLink } from "@/components/time-machine-game/BracketControl";
import { DoudReaction } from "@/components/time-machine-game/DoudReaction";
import { COMPETITIVE_CHALLENGE } from "@/lib/time-machine-game/challenges";
import { formatVerifiedTime, type CreationForm, type MoveDirection } from "@/lib/time-machine-game/creation-history";
import type { RevealTier } from "@/lib/time-machine-game/reveal";

type Finish = {
  timeMs: number;
  beatDoud: boolean;
  beatOpponent: boolean | null;
  revealTier: RevealTier;
  rank: number | null;
};

export function CompetitivePlay() {
  const params = useSearchParams();
  const runId = params.get("id") ?? "";
  const [index, setIndex] = useState<number>(COMPETITIVE_CHALLENGE.startIndex);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [finish, setFinish] = useState<Finish | null>(null);
  const [opponent, setOpponent] = useState<{ username: string; timeMs: number } | null>(null);
  const [lockedUntil, setLockedUntil] = useState(0);

  useEffect(() => {
    if (!runId) return;
    let cancelled = false;
    fetch(`/api/tm-game/runs/${encodeURIComponent(runId)}`)
      .then(async (res) => ({ ok: res.ok, data: await res.json() }))
      .then(({ ok, data }) => {
        if (cancelled) return;
        if (!ok) {
          setError(data.error ?? "This run is not open.");
          return;
        }
        if (typeof data.index === "number") setIndex(data.index);
        if (typeof data.startedAt === "string") setStartedAt(Date.parse(data.startedAt));
        if (data.opponent?.username) setOpponent(data.opponent);
        if (data.status && data.status !== "open") setError("That run is already closed.");
        setNow(Date.now());
      })
      .catch(() => {
        if (!cancelled) setError("This run is not open.");
      });
    return () => {
      cancelled = true;
    };
  }, [runId]);

  useEffect(() => {
    if (startedAt == null || finish) return;
    const id = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [startedAt, finish]);

  async function step(direction: MoveDirection) {
    if (!runId || busy || finish) return;
    if (Date.now() < lockedUntil) return;
    if (startedAt != null && Date.now() < startedAt + COMPETITIVE_CHALLENGE.minMoveGapMs) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/tm-game/runs/${encodeURIComponent(runId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ direction }),
      });
      const data = (await res.json()) as { index?: number; solved?: boolean; error?: string };
      if (typeof data.index !== "number") {
        setError(data.error === "too_fast" ? "Wait for the dial." : "That move was not accepted.");
        return;
      }
      setIndex(data.index);
      setLockedUntil(Date.now() + COMPETITIVE_CHALLENGE.moveLockMs);
      if (data.solved) await complete();
    } finally {
      setBusy(false);
    }
  }

  async function complete() {
    const res = await fetch(`/api/tm-game/runs/${encodeURIComponent(runId)}`, { method: "PUT" });
    const data = (await res.json()) as Finish & { error?: string };
    if (!res.ok) {
      setError("The server did not verify that run.");
      return;
    }
    setFinish(data);
  }

  const forms = COMPETITIVE_CHALLENGE.nodes.map((node) => node.form) as CreationForm[];
  const cooling = now < lockedUntil || (startedAt != null && now < startedAt + COMPETITIVE_CHALLENGE.minMoveGapMs);
  const elapsed = startedAt == null ? 0 : Math.max(0, now - startedAt);

  return (
    <div className="esi-tm-game">
      <div className="esi-tm-stage">
        <LandingTimeMachine
          quiet
          puzzle={{
            index,
            forms,
            stamps: COMPETITIVE_CHALLENGE.nodes.map((node) => node.stamp),
            onStep: finish ? undefined : step,
          }}
        />
      </div>
      <p className="esi-tm-clock">{finish ? formatVerifiedTime(finish.timeMs) : formatVerifiedTime(elapsed)}</p>
      {finish ? null : (
        <div className="esi-landing__memory-actions">
          <BracketButton onClick={() => step("rewind")} disabled={busy || cooling || Boolean(finish) || index <= 0}>
            rewind
          </BracketButton>
          <BracketButton
            onClick={() => step("fast-forward")}
            disabled={busy || cooling || Boolean(finish) || index >= forms.length - 1}
          >
            fast forward
          </BracketButton>
        </div>
      )}
      {error ? <p>{error}</p> : null}
      {finish ? (
        <div className="esi-tm-found">
          <DoudReaction tier={finish.revealTier} />
          <p>Verified {formatVerifiedTime(finish.timeMs)}.</p>
          <p>
            {finish.beatOpponent === true
              ? `You beat @${opponent?.username ?? "them"}.`
              : finish.beatOpponent === false
                ? "Their record still stands."
                : finish.beatDoud
                  ? "You beat Doud."
                  : "Doud is still ahead."}
          </p>
          {finish.rank ? <p>Rank {finish.rank}.</p> : null}
          <BracketLink href="/time-travel/play/board">Rankings</BracketLink>
        </div>
      ) : null}
      {opponent ? <p className="sr-only">Chasing @{opponent.username}</p> : null}
    </div>
  );
}
