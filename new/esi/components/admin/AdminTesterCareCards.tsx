"use client";

import { useState } from "react";
import { formatTestWindow, type TestWindow } from "@/lib/beta/join-beta-program";

export type CareTester = {
  requestId: string;
  email: string;
  name: string | null;
  userId: string | null;
  programEndsAt: string | null;
  discontinuedAt: string | null;
  testWindows: TestWindow[];
  reportCount: number;
  openCount: number;
  reportsThisWeek: number;
  reportsToday: number;
  lastPromptAt: string | null;
  lastPromptStage: string | null;
  promptsThisWeek: number;
  lastCheckinAt: string | null;
  lastCheckinResponse: string | null;
  lastActiveAt: string | null;
  echoConnects7d: number;
  echoRecords7d: number;
  moments7d: number;
  webViews7d: number;
  productViews7d: Record<string, number>;
  lovesMost: string[];
  memorySaving: boolean;
  vaultCount: number;
  commitCount: number;
  storageBytes: number;
  identityLinked: boolean;
  careStage: "unlinked" | "silent" | "prompted" | "reporting" | "engaged";
  nextAction: "nudge_sign_in" | "send_prompt" | "send_checkin" | "none";
  scheduledWindowsPerWeek: number;
  hoursLoggedMinutes7d: number;
  hoursLoggedDays7d: number;
  reportsByProduct: Record<string, number>;
  topSurfaces7d: { surface: string; feature: string | null; views: number }[];
  echoEvents7d: Record<string, number>;
  topCommands7d?: { command: string; count: number }[];
  accessKind?: "stripe" | "complimentary" | "trial" | "none";
  loungeThreads: number;
  loungeReplies: number;
  momentsAllTime: number;
  lastMemoryAt: string | null;
  subscriptionStatus: string | null;
};

const STAGE_LABEL: Record<CareTester["careStage"], string> = {
  unlinked: "Unlinked",
  silent: "Silent",
  prompted: "Prompted",
  reporting: "Reporting",
  engaged: "Engaged",
};

function productLine(pv: Record<string, number> | undefined): string {
  return ["echo", "inum", "orwrd", "mist"]
    .map((k) => `${k[0]!.toUpperCase()}:${pv?.[k] ?? 0}`)
    .join(" ");
}

function fmtBytes(n: number): string {
  if (!n) return "0 B";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function nextActionLabel(a: CareTester["nextAction"]): string {
  if (a === "nudge_sign_in") return "Nudge sign-in";
  if (a === "send_prompt") return "Send report prompt";
  if (a === "send_checkin") return "Weekly check-in";
  return "Up to date";
}

type Props = {
  testers: CareTester[];
  busy: boolean;
  onAction: (
    requestId: string,
    action: "send_report_prompt" | "send_weekly_checkin" | "nudge_sign_in",
    email?: string,
  ) => Promise<void>;
  onRefreshSnapshots: () => Promise<void>;
};

export function AdminTesterCareCards({
  testers,
  busy,
  onAction,
  onRefreshSnapshots,
}: Props) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | CareTester["careStage"]>("all");

  const visible =
    filter === "all" ? testers : testers.filter((t) => t.careStage === filter);

  const counts = {
    unlinked: testers.filter((t) => t.careStage === "unlinked").length,
    silent: testers.filter((t) => t.careStage === "silent").length,
    prompted: testers.filter((t) => t.careStage === "prompted").length,
    reporting: testers.filter((t) => t.careStage === "reporting").length,
    engaged: testers.filter((t) => t.careStage === "engaged").length,
  };

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {(
            [
              ["all", `All (${testers.length})`],
              ["unlinked", `Unlinked (${counts.unlinked})`],
              ["silent", `Silent (${counts.silent})`],
              ["prompted", `Prompted (${counts.prompted})`],
              ["reporting", `Reporting (${counts.reporting})`],
              ["engaged", `Engaged (${counts.engaged})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className="esi-admin__refresh"
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
              style={{
                opacity: filter === id ? 1 : 0.7,
                fontWeight: filter === id ? 600 : 400,
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="esi-admin__refresh"
          disabled={busy}
          onClick={() => void onRefreshSnapshots()}
        >
          Refresh analytics cache
        </button>
      </div>

      <div
        style={{
          display: "grid",
          gap: 12,
          gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
        }}
      >
        {visible.map((t) => {
          const open = expanded === t.requestId;
          return (
            <article
              key={t.requestId}
              style={{
                border: "1px solid rgba(128,128,128,0.28)",
                borderRadius: 10,
                padding: "14px 14px 12px",
                background:
                  t.careStage === "unlinked" || t.careStage === "silent"
                    ? "rgba(180,80,40,0.07)"
                    : "transparent",
              }}
            >
              <header
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 8,
                  alignItems: "flex-start",
                }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>{t.name || "–"}</div>
                  <a
                    href={`/admin/application?q=${encodeURIComponent(t.email)}`}
                    style={{ fontSize: 12 }}
                  >
                    {t.email}
                  </a>
                </div>
                <span
                  style={{
                    fontSize: 11,
                    padding: "2px 8px",
                    borderRadius: 999,
                    border: "1px solid rgba(128,128,128,0.35)",
                    whiteSpace: "nowrap",
                  }}
                >
                  {STAGE_LABEL[t.careStage]}
                </span>
              </header>

              <p style={{ margin: "10px 0 6px", fontSize: 13, opacity: 0.85 }}>
                Next: <strong>{nextActionLabel(t.nextAction)}</strong>
                {" · "}
                {t.promptsThisWeek} prompts / {t.reportsThisWeek} reports this week
              </p>

              <div style={{ fontSize: 12, opacity: 0.8, lineHeight: 1.45 }}>
                <div>{productLine(t.productViews7d)}</div>
                <div>
                  web {t.webViews7d} · mem{" "}
                  {t.memorySaving ? `${t.vaultCount}v/${t.commitCount}c` : t.identityLinked ? "idle" : "unlinked"}
                  {" · "}
                  Echo {t.echoConnects7d}c/{t.echoRecords7d}r
                </div>
                <div>
                  Hours: {t.scheduledWindowsPerWeek} window
                  {t.scheduledWindowsPerWeek === 1 ? "" : "s"}/wk scheduled ·{" "}
                  {t.hoursLoggedMinutes7d}m logged (7d)
                </div>
                <div>
                  Funnel: prompts {t.promptsThisWeek} → reports {t.reportsThisWeek}
                  {t.lastCheckinResponse ? ` → check-in ${t.lastCheckinResponse}` : ""}
                  {t.memorySaving ? " → memory saving" : ""}
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 6,
                  marginTop: 12,
                }}
              >
                {t.nextAction === "nudge_sign_in" && !t.discontinuedAt ? (
                  <button
                    type="button"
                    className="esi-careers-hero-grid__cta"
                    disabled={busy}
                    onClick={() => void onAction(t.requestId, "nudge_sign_in", t.email)}
                  >
                    Nudge sign-in
                  </button>
                ) : null}
                {!t.discontinuedAt ? (
                  <>
                    <button
                      type="button"
                      className="esi-admin__refresh"
                      disabled={busy}
                      onClick={() => void onAction(t.requestId, "send_report_prompt")}
                    >
                      Report prompt
                    </button>
                    <button
                      type="button"
                      className="esi-admin__refresh"
                      disabled={busy}
                      onClick={() => void onAction(t.requestId, "send_weekly_checkin")}
                    >
                      Check-in
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  className="esi-admin__refresh"
                  onClick={() => setExpanded(open ? null : t.requestId)}
                >
                  {open ? "Hide detail" : "Detail"}
                </button>
              </div>

              {open ? (
                <div
                  style={{
                    marginTop: 12,
                    paddingTop: 12,
                    borderTop: "1px solid rgba(128,128,128,0.22)",
                    fontSize: 12,
                    display: "grid",
                    gap: 6,
                  }}
                >
                  <div>
                    Windows:{" "}
                    {t.testWindows.length
                      ? t.testWindows.map(formatTestWindow).join("; ")
                      : "–"}
                  </div>
                  <div>
                    Ends:{" "}
                    {t.programEndsAt
                      ? new Date(t.programEndsAt).toLocaleDateString()
                      : "–"}
                    {t.subscriptionStatus ? ` · sub ${t.subscriptionStatus}` : ""}
                    {t.accessKind && t.accessKind !== "none"
                      ? ` · ${t.accessKind === "stripe" ? "paid" : t.accessKind === "complimentary" ? "waived" : t.accessKind}`
                      : ""}
                  </div>
                  <div>
                    Commands 7d:{" "}
                    {t.topCommands7d?.length
                      ? t.topCommands7d
                          .slice(0, 6)
                          .map((c) => `${c.command}×${c.count}`)
                          .join(", ")
                      : "none"}
                  </div>
                  <div>
                    Identity:{" "}
                    {t.identityLinked
                      ? `linked (${t.userId?.slice(0, 8)}…)`
                      : "not linked: sign-in required for product/web/memory"}
                  </div>
                  <div>
                    Loves: {t.lovesMost?.length ? t.lovesMost.join(" · ") : "–"}
                  </div>
                  <div>
                    Memory: {t.memorySaving ? "saving" : "no"} ·{" "}
                    {fmtBytes(t.storageBytes ?? 0)} · moments {t.momentsAllTime}
                  </div>
                  <div>
                    Reports by product:{" "}
                    {Object.keys(t.reportsByProduct || {}).length
                      ? Object.entries(t.reportsByProduct)
                          .map(([p, n]) => `${p}:${n}`)
                          .join(", ")
                      : "none"}
                  </div>
                  <div>
                    Lounge: {t.loungeThreads} threads · {t.loungeReplies} replies
                  </div>
                  <div>
                    Last active:{" "}
                    {t.lastActiveAt
                      ? new Date(t.lastActiveAt).toLocaleString()
                      : "–"}
                  </div>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>

      {!visible.length ? (
        <p style={{ opacity: 0.7 }}>No testers in this filter.</p>
      ) : null}
    </div>
  );
}
