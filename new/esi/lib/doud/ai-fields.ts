/**
 * Catalog of user data Doud and Esi already hold, vs what we store
 * only after a Yes at install. Admin reads this list. No mesh bytes.
 */

export type DoudAiFieldNeed = "run" | "teach" | "consent";

export type DoudAiField = {
  id: string;
  label: string;
  need: DoudAiFieldNeed;
  source: string;
};

export const DOUD_AI_FIELDS: DoudAiField[] = [
  { id: "user_id", label: "Account id", need: "run", source: "auth" },
  { id: "email", label: "Email", need: "run", source: "auth" },
  { id: "handle", label: "Handle", need: "run", source: "esi_profiles" },
  { id: "name", label: "Name", need: "run", source: "esi_profiles" },
  { id: "plan", label: "Plan", need: "run", source: "user_subscriptions" },
  { id: "created_at", label: "Joined", need: "run", source: "esi_profiles" },
  { id: "hosts", label: "Hosts (Rhino, Illustrator)", need: "teach", source: "analytics connect" },
  { id: "vault_count", label: "Vaults", need: "teach", source: "projects" },
  { id: "seal_count", label: "Seals", need: "teach", source: "ooo_echo_seals" },
  { id: "last_seal", label: "Last Seal name", need: "teach", source: "ooo_echo_seals" },
  { id: "last_active", label: "Last activity", need: "teach", source: "analytics_events" },
  { id: "ux_opted_in", label: "UX consent", need: "consent", source: "doud_ux_consent" },
  { id: "doud_wakes", label: "Doud wakes", need: "consent", source: "doud.wake" },
  { id: "doud_actions", label: "Named Doud commands", need: "consent", source: "doud.action" },
  { id: "doud_lessons", label: "Doud lessons", need: "consent", source: "doud.lesson" },
  { id: "esi_pages", label: "Esi workspace pages", need: "consent", source: "esi.page" },
];

export const DOUD_AI_NEVER = [
  "Geometry or mesh bytes",
  "Screenshots from Doud vision (used once, not stored)",
  "Raw speech or typed utterances",
  "Passwords, tokens, or device lease secrets",
];
