/** ESI time-spend pills for Mine Activity. Not a GitHub contribution calendar. */

export const PULSE_MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export type PulseTimePill = {
  month: string;
  minutes: number;
  label: string;
  level: 0 | 1 | 2 | 3;
};

const MIN_PER_PULSE = 20;
const MIN_PER_MOMENT = 30;

export function formatSpendLabel(minutes: number): string {
  const n = Math.max(0, Math.floor(Number(minutes) || 0));
  if (n <= 0) return "0";
  if (n < 60) return `${n}m`;
  const hours = n / 60;
  if (hours < 10) return `${hours.toFixed(1).replace(/\.0$/, "")}h`;
  return `${Math.round(hours)}h`;
}

function spendLevel(minutes: number): PulseTimePill["level"] {
  if (minutes <= 0) return 0;
  if (minutes < 60) return 1;
  if (minutes < 180) return 2;
  return 3;
}

export function pulseTimePills(input: {
  year: number;
  days?: Array<{ date: string; count?: number; events?: number }>;
  moments?: Array<{ createdAt: string }>;
}): PulseTimePill[] {
  const minutes = Array.from({ length: 12 }, () => 0);
  for (const day of input.days ?? []) {
    const dt = new Date(`${day.date}T12:00:00Z`);
    if (dt.getUTCFullYear() !== input.year) continue;
    const weight = Number(day.events) || Number(day.count) || 0;
    if (weight <= 0) continue;
    minutes[dt.getUTCMonth()] += Math.round(weight * MIN_PER_PULSE);
  }
  for (const moment of input.moments ?? []) {
    const dt = new Date(moment.createdAt);
    if (!Number.isFinite(dt.getTime()) || dt.getFullYear() !== input.year) continue;
    minutes[dt.getMonth()] += MIN_PER_MOMENT;
  }
  return PULSE_MONTH_LABELS.map((month, index) => ({
    month,
    minutes: minutes[index],
    label: formatSpendLabel(minutes[index]),
    level: spendLevel(minutes[index]),
  }));
}

export function totalSpendMinutes(pills: readonly PulseTimePill[]): number {
  return pills.reduce((sum, pill) => sum + pill.minutes, 0);
}
