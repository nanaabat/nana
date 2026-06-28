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
  if (!raw) return [1, 2, 3, 4, 5];
  return raw
    .split(",")
    .map((d) => Number.parseInt(d.trim(), 10))
    .filter((d) => d >= 0 && d <= 6);
}

export function getBetaIntroSchedulerConfig(): BetaIntroSchedulerConfig {
  return {
    hosts: parseHosts(),
    timezone: env.ESI_BETA_SCHEDULER_TIMEZONE?.trim() || "America/New_York",
    slotMinutes: parseIntEnv(env.ESI_BETA_SCHEDULER_SLOT_MINUTES, 30),
    startHour: parseIntEnv(env.ESI_BETA_SCHEDULER_START_HOUR, 9),
    endHour: parseIntEnv(env.ESI_BETA_SCHEDULER_END_HOUR, 17),
    weekdays: parseWeekdays(),
    horizonDays: parseIntEnv(env.ESI_BETA_SCHEDULER_HORIZON_DAYS, 21),
    maxSlots: parseIntEnv(env.ESI_BETA_SCHEDULER_MAX_SLOTS, 48),
  };
}

export function isBetaIntroSchedulerConfigured(): boolean {
  return getBetaIntroSchedulerConfig().hosts.length > 0;
}

export function hostDisplayName(email: string): string {
  const normalized = email.trim().toLowerCase();
  const hosts = getBetaIntroSchedulerConfig().hosts.map((h) => h.toLowerCase());
  const index = hosts.indexOf(normalized);
  if (index >= 0) return `Team Lead ${index + 1}`;
  return "Team Lead";
}
