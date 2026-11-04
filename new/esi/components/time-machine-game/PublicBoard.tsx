"use client";

import { useEffect, useState } from "react";
import { LeaderList } from "@/components/time-machine-game/ChallengeSelect";
import type { RevealTier } from "@/lib/time-machine-game/reveal";

type BoardRow = { username: string; bestTimeMs: number; rank: number; revealTier: RevealTier };

export function PublicBoard() {
  const [rows, setRows] = useState<BoardRow[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/tm-game/runs")
      .then((res) => res.json())
      .then((data: { leaderboard?: BoardRow[]; error?: string }) => {
        if (cancelled) return;
        if (!Array.isArray(data.leaderboard)) {
          setError(data.error ?? "The board could not be loaded.");
          setRows([]);
          return;
        }
        setRows(data.leaderboard);
      })
      .catch(() => {
        if (!cancelled) {
          setError("The board could not be loaded.");
          setRows([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="esi-tm-game esi-tm-game--stack">
      <h1>Rankings</h1>
      {rows == null ? <p>Loading verified times.</p> : null}
      {error ? <p>{error}</p> : null}
      {rows ? <LeaderList rows={rows} /> : null}
    </div>
  );
}
