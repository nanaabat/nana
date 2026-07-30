import { parseAdminEmails } from "@/lib/billing/admin";
import { env } from "@/config/env";

export type BetaIntroSchedulerConfig = {
  hosts: string[];
  timezone: string;
  slotMinutes: number;
  startHour: number;
  endHour: number;
  weekdays: number[];
  horizonDays: number;
  maxSlots: number;
};

function parseIntEnv(value: string | undefined, fallback: number): number {
  const n = Number.parseInt(value ?? "", 10);
  return Number.isFinite(n) ? n : fallback;
}

function parseHosts(): string[] {
  const raw = env.ESI_BETA_SCHEDULER_HOSTS?.trim();
  if (raw) {
    return raw
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
  }
  return parseAdminEmails();
}

function parseWeekdays(): number[] {
  const raw = env.ESI_BETA_SCHEDULER_DAYS?.trim();
  // Default Mon–Sun (JS weekday: 0=Sun … 6=Sat) so /beta and /join-beta
  // kickoffs include weekends; override via ESI_BETA_SCHEDULER_DAYS if needed.
  if (!raw) return [0, 1, 2, 3, 4, 5, 6];
  return raw
    .split(",")
    .map((d) => Number.parseInt(d.trim(), 10))
    .filter((d) => d >= 0 && d <= 6);
}

export function getBetaIntroSchedulerConfig(): BetaIntroSchedulerConfig {
  return {
    hosts: parseHosts(),
    timezone: env.ESI_BETA_SCHEDULER_TIMEZONE?.trim() || "America/New_York",
    slotMinutes: parseIntEnv(env.ESI_BETA_SCHEDULER_SLOT_MINUTES, 60),
    startHour: parseIntEnv(env.ESI_BETA_SCHEDULER_START_HOUR, 9),
    endHour: parseIntEnv(env.ESI_BETA_SCHEDULER_END_HOUR, 21),
    weekdays: parseWeekdays(),
    horizonDays: parseIntEnv(env.ESI_BETA_SCHEDULER_HORIZON_DAYS, 7),
    // Enough for this week + next week of hourly slots (join-beta uses ~14 days).
    maxSlots: parseIntEnv(env.ESI_BETA_SCHEDULER_MAX_SLOTS, 250),
  };
}

export function isBetaIntroSchedulerConfigured(): boolean {
  return getBetaIntroSchedulerConfig().hosts.length > 0;
}

export const ESI_TEAM_LABEL = "Esi Team";

/** Applicant-facing host label always the team, not individual names. */
export function hostDisplayName(_email: string): string {
  return ESI_TEAM_LABEL;
}
