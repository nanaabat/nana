/** Client-ingest allowlist for POST /api/analytics/events (Rhino + future connectors). */

export const ALLOWED_ANALYTICS_EVENTS = new Set([
  "connect.succeeded",
  "connect.failed",
  "connect.disconnected",
  "session.duration_minutes",
  "record.submitted",
  "land.completed",
  "land.wrong_reported",
  "history.panel.opened",
  "branch.forked",
  "branch.merged",
  "core.unreachable",
  "core.recovered",
  "echo.seal",
  "echo.compare.on",
  "echo.compare.off",
  "echo.knife",
  "tip_cad.committed",
  "tip_cad.failed",
  "tip_cad.skipped",
  "command.used",
  "trace.carry",
  "mist.link_bind",
  "offline.retry_clicked",
  "offline.journal_enqueued",
  "offline.journal_flushed",
  "offline.journal_flush_failed",
  "offline.outbox_enqueued",
  "offline.outbox_flushed",
  "offline.outbox_flush_failed",
  "offline.queue_depth",
  "offline.concurrent_rebase_ok",
  "offline.concurrent_fork",
  "offline.concurrent_fork_ux",
  "offline.cloud_path_warn",
  "offline.appdata_fresh_profile",
  "offline.access_revoked",
  "offline.auth_stuck",
  "offline.queue_cleared",
  "offline.corrupt_jsonl",
  "offline.disk_full",
  "offline.second_instance_blocked",
  "offline.land_blocked_local_only",
  "offline.land_blocked_pending_blobs",
  "share.opened",
  "share.mode",
  "share.adapter",
  "share.landed",
]);

export function normalizeCommandName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cmd = raw.trim().slice(0, 128);
  if (!cmd || cmd === "unknown" || cmd === "rhino_action") return null;
  return cmd;
}
