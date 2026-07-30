"use client";

/**
 * Calendar-style activity heatmap. One cell per day; color = intensity (green scale).
 * Data: array of { date: "YYYY-MM-DD", count: number } (or level via count bucketing).
 * See docs/esi-mvp-ui-requirements.md §4.2.
 */

import { useMemo, useEffect, useRef, useState } from "react";

export interface DayActivity {
  date: string;
  count: number;
  /** Commits + project creations (etc.); shown in tooltip when present */
  events?: number;
}

interface ActivityHeatmapProps {
  /** Last N days to show (e.g. 365). Cells are rendered in rows of 7 (Sun-Sat). */
  days: DayActivity[];
  /** Max count for scaling color (default: max in data) */
  maxCount?: number;
  /** Accessibility label */
  ariaLabel?: string;
  /** `esi` = monochrome pulse grid; default = GitHub green */
  variant?: "default" | "esi";
  /** Scale grid down to fit container width (public pulse card). */
  fitContainer?: boolean;
}

/** Monochrome pulse fill via --esi-heat-* (theme-tuned for light + dark). */
function heatFill(events: number, maxEvents: number, variant: "default" | "esi"): string {
  if (events <= 0 || maxEvents <= 0) return "";
  if (variant === "esi") {
    if (maxEvents <= 1) {
      return "var(--esi-heat-1)";
    }
    const t = Math.min(1, Math.max(0, (events - 1) / (maxEvents - 1)));
    const level = Math.min(5, Math.max(1, Math.round(1 + t * 4)));
    return `var(--esi-heat-${level})`;
  }
  const minL = 20;
  const maxL = 58;
  const minS = 32;
  const maxS = 78;
  if (maxEvents <= 1) {
    return `hsl(142 ${minS}% ${minL}% / 0.5)`;
  }
  const t = Math.min(1, Math.max(0, (events - 1) / (maxEvents - 1)));
  const L = minL + t * (maxL - minL);
  const S = minS + t * (maxS - minS);
  const alpha = 0.45 + t * 0.55;
  return `hsl(142 ${S}% ${L}% / ${alpha})`;
}

function legendStops(variant: "default" | "esi"): string[] {
  if (variant === "esi") {
    return [1, 2, 3, 4, 5].map((level) => `var(--esi-heat-${level})`);
  }
  const maxE = 6;
  return [1, 2, 3, 4, 5, 6].map((e) => heatFill(e, maxE, variant));
}

function getLevel(count: number, max: number): 0 | 1 | 2 | 3 {
  if (max <= 0 || count <= 0) return 0;
  const ratio = count / max;
  if (ratio >= 0.75) return 3;
  if (ratio >= 0.5) return 2;
  if (ratio >= 0.25) return 1;
  return 0;
}

function formatLongDate(dateIso: string): string {
  const d = new Date(`${dateIso}T00:00:00.000Z`);
  return d.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function levelLabel(level: 0 | 1 | 2 | 3): string {
  switch (level) {
    case 0:
      return "No activity";
    case 1:
      return "Low activity";
    case 2:
      return "Medium activity";
    case 3:
      return "High activity";
  }
}

export function ActivityHeatmap({
  days,
  maxCount,
  ariaLabel = "Activity by day",
  variant = "default",
  fitContainer = false,
}: ActivityHeatmapProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [fitScale, setFitScale] = useState(1);
  const max = maxCount ?? Math.max(1, ...days.map((d) => d.count));
  const byDate = new Map(days.map((d) => [d.date, d.count]));

  const noneClass = "esi-activity-cell esi-activity-cell--none";
  const filledClass = "esi-activity-cell esi-activity-cell--filled";

  // Expect `days` to already be a contiguous range (from API or deterministic mock).
  // Render as GitHub-style weekly columns (weeks x 7 rows).
  const { weeks, monthLabels, maxHeat } = useMemo(() => {
    const sorted = [...days].sort((a, b) => (a.date < b.date ? -1 : 1));
    if (sorted.length === 0)
      return {
        weeks: [] as { date: string; count: number; events?: number; heatEvents: number }[][],
        monthLabels: [] as { idx: number; label: string }[],
        maxHeat: 0,
      };

    const first = new Date(`${sorted[0].date}T00:00:00.000Z`);
    const last = new Date(`${sorted[sorted.length - 1].date}T00:00:00.000Z`);

    // Pad start to Sunday, end to Saturday for full weeks.
    const start = new Date(first);
    start.setUTCDate(start.getUTCDate() - start.getUTCDay());
    const end = new Date(last);
    end.setUTCDate(end.getUTCDate() + (6 - end.getUTCDay()));

    const eventsByDate = new Map(
      days.filter((d) => d.events != null).map((d) => [d.date, d.events as number])
    );
    const all: { date: string; count: number; events?: number; heatEvents: number }[] = [];
    for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
      const dateStr = d.toISOString().slice(0, 10);
      const evRaw = eventsByDate.get(dateStr);
      const cnt = byDate.get(dateStr) ?? 0;
      const heatEvents =
        evRaw != null && evRaw > 0
          ? evRaw
          : cnt > 0
            ? Math.max(1, Math.round(cnt))
            : 0;
      all.push({
        date: dateStr,
        count: cnt,
        events: evRaw,
        heatEvents,
      });
    }

    const maxHeat = Math.max(0, ...all.map((c) => c.heatEvents));

    const weeks: typeof all[] = [];
    for (let i = 0; i < all.length; i += 7) weeks.push(all.slice(i, i + 7));

    // Month labels at the first week where month changes (year-aware to avoid duplicate Jan).
    const labels: { idx: number; label: string }[] = [];
    let lastMonthKey = "";
    weeks.forEach((w, idx) => {
      const monthKey = w[0].date.slice(0, 7);
      if (monthKey !== lastMonthKey) {
        lastMonthKey = monthKey;
        const d = new Date(`${w[0].date}T00:00:00.000Z`);
        const monthName = d.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
        const yearSuffix = d.getUTCMonth() === 0 && labels.length > 0 ? ` '${String(d.getUTCFullYear()).slice(-2)}` : "";
        labels.push({ idx, label: `${monthName}${yearSuffix}` });
      }
    });

    return { weeks, monthLabels: labels, maxHeat };
  }, [days, byDate]);

  const monthLabelByWeek = useMemo(() => {
    const map = new Map<number, string>();
    for (const m of monthLabels) map.set(m.idx, m.label);
    return map;
  }, [monthLabels]);

  const maxForScale = Math.max(maxHeat, 1);
  const stops = legendStops(variant);

  useEffect(() => {
    if (!fitContainer) {
      setFitScale(1);
      return;
    }
    const scroll = scrollRef.current;
    const track = trackRef.current;
    if (!scroll || !track) return;

    const update = () => {
      const natural = track.offsetWidth;
      const available = scroll.clientWidth;
      if (natural <= 0 || available <= 0) return;
      const scale = Math.min(1, available / natural);
      setFitScale(scale);
      scroll.style.height = `${track.offsetHeight * scale}px`;
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(scroll);
    ro.observe(track);
    return () => ro.disconnect();
  }, [fitContainer, weeks.length]);

  return (
    <div className="esi-activity-heatmap" role="img" aria-label={ariaLabel}>
      <div className="esi-activity-heatmap__body flex gap-3">
        <div className="esi-activity-heatmap__y text-xs text-[var(--esi-text-muted)]">
          <div className="esi-activity-heatmap__month-spacer h-3" aria-hidden />
          <div className="mt-[14px]">M</div>
          <div className="mt-[14px]">W</div>
          <div className="mt-[14px]">F</div>
        </div>
        <div
          ref={scrollRef}
          className={`esi-activity-heatmap__columns esi-activity-heatmap__scroll min-w-0 flex-1${fitContainer ? " esi-activity-heatmap__scroll--fit" : ""}`}
        >
          <div
            ref={trackRef}
            className="esi-activity-heatmap__track"
            style={
              fitContainer
                ? {
                    transform: `scale(${fitScale})`,
                    transformOrigin: "top left",
                    width: fitScale < 1 ? `${100 / fitScale}%` : undefined,
                  }
                : undefined
            }
          >
            <div className="esi-activity-heatmap__months mb-2 flex gap-1">
              {weeks.map((_, wIdx) => (
                <div
                  key={`month-${wIdx}`}
                  className="esi-activity-heatmap__month h-3 w-3 shrink-0 text-[10px] leading-3 text-[var(--esi-text-muted)]"
                >
                  {monthLabelByWeek.get(wIdx) ?? ""}
                </div>
              ))}
            </div>
            <div className="esi-activity-heatmap__grid flex gap-1">
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-0.5">
              {week.map((cell) => {
                const level = getLevel(cell.count, max);
                const fill =
                  cell.heatEvents > 0
                    ? heatFill(cell.heatEvents, maxForScale, variant)
                    : "";
                return (
                  <div key={cell.date} className="group relative">
                    <div
                      className={`h-3 w-3 rounded-sm transition group-hover:ring-2 group-hover:ring-[color-mix(in_srgb,var(--esi-text)_35%,transparent)] group-hover:ring-offset-2 group-hover:ring-offset-[var(--esi-bg)] ${
                        fill ? filledClass : noneClass
                      }`}
                      style={fill ? { backgroundColor: fill } : undefined}
                      title={`${cell.date}`}
                    />
                    <div className="pointer-events-none absolute -top-12 left-1/2 z-10 w-max -translate-x-1/2 rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-3 py-2 text-xs text-[var(--esi-text)] opacity-0 shadow-xl transition-opacity group-hover:opacity-100">
                      <div className="font-medium">{formatLongDate(cell.date)}</div>
                      <div className="mt-0.5 text-[var(--esi-text-muted)]">
                        {cell.events != null && cell.events > 0
                          ? `${cell.events} ${cell.events === 1 ? "event" : "events"} · commits & workspace`
                          : levelLabel(level)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
            </div>
          </div>
        </div>
      </div>

      <p className="esi-activity-heatmap__legend mt-2 flex flex-wrap items-center gap-3 text-xs text-[var(--esi-text-muted)]">
        <span>Less</span>
        <span className="flex gap-0.5" aria-hidden>
          {stops.map((bg, i) => (
            <span
              key={i}
              className="esi-activity-cell esi-activity-cell--filled h-3 w-3 rounded-sm"
              style={{ backgroundColor: bg }}
            />
          ))}
        </span>
        <span>More activity</span>
      </p>
    </div>
  );
}
