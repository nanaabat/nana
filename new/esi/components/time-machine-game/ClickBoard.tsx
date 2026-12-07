"use client";

import { useEffect, useState } from "react";

type Row = { rank: number; username: string; points: number; you: boolean };
type Span = "all" | "week";

export function ClickBoard({ refreshKey = 0 }: { refreshKey?: number }) {
  const [span, setSpan] = useState<Span>("all");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [you, setYou] = useState<Row | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancel = false;
    setError("");
    fetch(`/api/doud-click/board?span=${span}`)
      .then(async (res) => {
        const data = (await res.json()) as { rows?: Row[]; you?: Row | null; error?: string };
        if (cancel) return;
        if (!res.ok || !Array.isArray(data.rows)) {
          setRows([]);
          setYou(null);
          setError(data.error ?? "Scores are not ready yet.");
          return;
        }
        setRows(data.rows);
        setYou(data.you ?? null);
      })
      .catch(() => {
        if (cancel) return;
        setRows([]);
        setYou(null);
        setError("Scores are not ready yet.");
      });
    return () => {
      cancel = true;
    };
  }, [span, refreshKey]);

  const outside = you && rows && !rows.some((row) => row.username === you.username) ? you : null;

  return (
    <section className="esi-click-board" aria-label="Board" data-testid="doud-click-board">
      <h2>Board</h2>
      <div className="esi-click-board__switch" role="tablist" aria-label="Board span">
        <button type="button" role="tab" aria-selected={span === "all"} onClick={() => setSpan("all")}>
          All time
        </button>
        <button type="button" role="tab" aria-selected={span === "week"} onClick={() => setSpan("week")}>
          This week
        </button>
      </div>
      {rows == null ? <p>Loading.</p> : null}
      {error ? <p>{error}</p> : null}
      {rows && rows.length === 0 && !error ? (
        <p data-testid="doud-click-empty">No scores yet. Play a round.</p>
      ) : null}
      {rows && rows.length > 0 ? (
        <ol>
          {rows.map((row) => (
            <li key={row.username} className={row.you ? "is-you" : undefined} aria-current={row.you ? "true" : undefined}>
              <span>{row.rank}</span>
              <span>{row.username}</span>
              <span>{row.points}</span>
            </li>
          ))}
          {outside ? (
            <li className="is-you esi-click-board__you" aria-current="true">
              <span>{outside.rank}</span>
              <span>{outside.username}</span>
              <span>{outside.points}</span>
            </li>
          ) : null}
        </ol>
      ) : null}
    </section>
  );
}
