"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BracketButton, BracketLink } from "@/components/time-machine-game/BracketControl";
import { DoudReaction } from "@/components/time-machine-game/DoudReaction";
import { formatVerifiedTime } from "@/lib/time-machine-game/creation-history";
import type { RevealTier } from "@/lib/time-machine-game/reveal";

type Opponent = { id: string; username: string; bestTimeMs: number; revealTier: RevealTier };
type BoardRow = { username: string; bestTimeMs: number; rank: number; revealTier: RevealTier };

export function ChallengeSelect() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [username, setUsername] = useState("");
  const [benchmarkMs, setBenchmarkMs] = useState<number | null>(null);
  const [opponents, setOpponents] = useState<Opponent[]>([]);
  const [board, setBoard] = useState<BoardRow[]>([]);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetch("/api/tm-game/session").then((res) => res.json()), fetch("/api/tm-game/runs").then((res) => res.json())])
      .then(([session, runs]) => {
        if (cancelled) return;
        if (!session.player?.verified) {
          router.replace("/time-travel/play/join");
          return;
        }
        setUsername(session.player.username);
        setBenchmarkMs(typeof runs.benchmarkMs === "number" ? runs.benchmarkMs : null);
        setOpponents(Array.isArray(runs.opponents) ? runs.opponents : []);
        setBoard(Array.isArray(runs.leaderboard) ? runs.leaderboard : []);
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) setError("The board could not be loaded.");
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function start(mode: "beat-doud" | "beat-player" | "record", opponentId?: string) {
    setError("");
    const res = await fetch("/api/tm-game/runs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode, opponentId }),
    });
    const data = (await res.json()) as { runId?: string; error?: string };
    if (!res.ok || !data.runId) {
      setError(data.error ?? "Could not start.");
      return;
    }
    router.push(`/time-travel/play/run?id=${encodeURIComponent(data.runId)}`);
  }

  if (!ready) {
    return (
      <div className="esi-tm-game">
        <p>{error || "Loading the board."}</p>
      </div>
    );
  }

  return (
    <div className="esi-tm-game esi-tm-game--stack">
      <h1>Choose your challenge</h1>
      <p>@{username}</p>
      <section className="esi-tm-choice">
        <h2>Beat Doud</h2>
        <p>Race against the machine.</p>
        {benchmarkMs != null ? <p>Doud&apos;s time is {formatVerifiedTime(benchmarkMs)}.</p> : null}
        <BracketButton onClick={() => start("beat-doud")}>Race</BracketButton>
      </section>
      <section className="esi-tm-choice">
        <h2>Beat a Doud</h2>
        <p>Think you&apos;re faster than another Doud?</p>
        {opponents.length === 0 ? <p>No verified records yet.</p> : null}
        {opponents.length > 0 && !picking ? <BracketButton onClick={() => setPicking(true)}>Choose a player</BracketButton> : null}
        {picking
          ? opponents.map((opponent) => (
              <button
                key={opponent.id}
                type="button"
                className="esi-tm-opponent"
                onClick={() => start("beat-player", opponent.id)}
              >
                <DoudReaction tier={opponent.revealTier} />
                <span>
                  @{opponent.username} {formatVerifiedTime(opponent.bestTimeMs)}
                </span>
              </button>
            ))
          : null}
      </section>
      <section className="esi-tm-choice">
        <h2>Set a New Record</h2>
        <p>Think you can top the board?</p>
        <BracketButton onClick={() => start("record")}>Start</BracketButton>
      </section>
      {error ? <p>{error}</p> : null}
      <LeaderList rows={board} />
      <button
        type="button"
        className="esi-tm-text"
        onClick={async () => {
          await fetch("/api/tm-game/session", { method: "DELETE" });
          router.replace("/time-travel/play/join");
        }}
      >
        Sign out
      </button>
    </div>
  );
}

export function LeaderList({ rows }: { rows: BoardRow[] }) {
  return (
    <section className="esi-tm-board" aria-labelledby="esi-tm-board-heading">
      <h2 id="esi-tm-board-heading">Rankings</h2>
      {rows.length === 0 ? <p>No verified times yet.</p> : null}
      {rows.length > 0 ? (
        <ol>
          {rows.map((row) => (
            <li key={row.username}>
              <span>{row.rank}</span>
              <span>@{row.username}</span>
              <span>{formatVerifiedTime(row.bestTimeMs)}</span>
              <DoudReaction tier={row.revealTier} />
            </li>
          ))}
        </ol>
      ) : null}
      <BracketLink href="/time-travel/play/board">Full board</BracketLink>
    </section>
  );
}
