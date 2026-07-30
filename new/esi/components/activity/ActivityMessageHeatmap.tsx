"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";

type Level = 0 | 1 | 2 | 3;

interface ActivityMessageHeatmapProps {
  message: string;
  ariaLabel?: string;
}

function clampMessage(raw: string): string {
  const cleaned = raw.trim().toUpperCase();
  // Keep it short and punchy for legibility in a grid.
  if (cleaned.length <= 16) return cleaned;

  // Conservative shorten rules for our MVP set.
  if (cleaned.includes("WELL DONE")) return "WELL DONE";
  if (cleaned.includes("EXCEPTIONAL")) return "EXCELLENT";
  if (cleaned.includes("CONSISTENCY")) return "CONSISTENT";
  if (cleaned.includes("MOMENTUM")) return "MOMENTUM";
  return cleaned.slice(0, 16);
}

function levelsFromAlpha(alpha: number): Level {
  // alpha is 0..255. Create a 3-step depth feel.
  if (alpha < 20) return 0;
  if (alpha < 80) return 1;
  if (alpha < 160) return 2;
  return 3;
}

export function ActivityMessageHeatmap({
  message,
  ariaLabel = "Momentum message",
}: ActivityMessageHeatmapProps) {
  const [grid, setGrid] = useState<Level[][]>([]);

  const text = useMemo(() => clampMessage(message), [message]);

function messageCellStyle(level: Level): CSSProperties {
  if (level === 0) {
    return {
      backgroundColor: "var(--esi-heat-empty)",
      boxShadow: "inset 0 0 0 1px var(--esi-heat-empty-ring)",
    };
  }
  const heat = level === 1 ? "var(--esi-heat-1)" : level === 2 ? "var(--esi-heat-3)" : "var(--esi-heat-5)";
  return {
    backgroundColor: heat,
    boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--esi-text) 8%, transparent)",
  };
}

  useEffect(() => {
    // Render message into a small canvas, then sample pixels into a grid.
    // This avoids hardcoding letter maps and keeps the effect consistent.
    const rows = 7;
    const cols = 64;

    const canvas = document.createElement("canvas");
    canvas.width = cols;
    canvas.height = rows;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, cols, rows);

    // Draw with a thick font; scale to fit.
    // We draw into a larger virtual size then downsample into our tiny grid.
    const hiScale = 6;
    const hiCanvas = document.createElement("canvas");
    hiCanvas.width = cols * hiScale;
    hiCanvas.height = rows * hiScale;
    const hi = hiCanvas.getContext("2d");
    if (!hi) return;

    hi.clearRect(0, 0, hiCanvas.width, hiCanvas.height);
    const theme = document.documentElement.getAttribute("data-esi-theme");
    hi.fillStyle = theme === "light" ? "#1d1d1f" : "#f5f5f7";
    hi.textBaseline = "middle";
    hi.textAlign = "center";
    // Pick a size that fits; tighten for longer text.
    const size = text.length <= 10 ? 32 : text.length <= 14 ? 24 : 20;
    hi.font = `900 ${size}px system-ui, -apple-system, Segoe UI, sans-serif`;

    // Slight upward nudge for optical centering.
    hi.fillText(text, hiCanvas.width / 2, hiCanvas.height / 2 - 2);

    // Downsample into the low-res canvas
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(hiCanvas, 0, 0, cols, rows);

    const img = ctx.getImageData(0, 0, cols, rows);
    const out: Level[][] = [];
    for (let y = 0; y < rows; y++) {
      const row: Level[] = [];
      for (let x = 0; x < cols; x++) {
        const idx = (y * cols + x) * 4;
        const a = img.data[idx + 3];
        row.push(levelsFromAlpha(a));
      }
      out.push(row);
    }

    setGrid(out);
  }, [text]);

  return (
    <div className="esi-activity-message" role="img" aria-label={ariaLabel}>
      <div className="inline-flex gap-1">
        {/* Grid: rows x cols, rendered as weekly columns style (cols) */}
        <div className="flex flex-col gap-0.5">
          {grid.length === 0
            ? Array.from({ length: 7 }).map((_, r) => (
                <div key={r} className="flex gap-0.5">
                  {Array.from({ length: 64 }).map((__, c) => (
                    <div
                      key={c}
                      className="h-3 w-3 rounded-sm"
                      style={messageCellStyle(0)}
                      aria-hidden
                    />
                  ))}
                </div>
              ))
            : grid.map((row, r) => (
                <div key={r} className="flex gap-0.5">
                  {row.map((lvl, c) => (
                    <div
                      key={c}
                      className="h-3 w-3 rounded-sm"
                      style={messageCellStyle(lvl)}
                      aria-hidden
                    />
                  ))}
                </div>
              ))}
        </div>
      </div>
      <p className="mt-3 flex items-center gap-4 text-xs text-[var(--esi-text-muted)]">
        <span>Fewer</span>
        <span className="flex gap-0.5">
          {[0, 1, 2, 3].map((l) => (
            <span
              key={l}
              className="h-3 w-3 rounded-sm"
              style={messageCellStyle(l as Level)}
              aria-hidden
            />
          ))}
        </span>
        <span>More</span>
      </p>
    </div>
  );
}

