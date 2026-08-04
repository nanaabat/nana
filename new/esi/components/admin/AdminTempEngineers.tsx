"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { TEMP_ENGINEER_AGREEMENT } from "@/lib/legal/beta-program-agreements";

type EngineerRow = {
  id: string;
  name: string;
  email: string;
  status: "invited" | "active" | "terminated";
  agreement_signed_at: string | null;
  access_end_at: string | null;
  systems_in_scope: string;
  github_username: string | null;
  github_provisioned_at: string | null;
  docs_access_granted_at: string | null;
  ooo_models_granted_at: string | null;
  invited_by: string | null;
  terminated_at: string | null;
  terminate_reason: string | null;
  created_at: string;
};

function formatWhen(iso: string | null): string {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function AdminTempEngineers({ adminEmail }: { adminEmail: string }) {
  const [rows, setRows] = useState<EngineerRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [accessEnd, setAccessEnd] = useState("");
  const [systems, setSystems] = useState(
    "GitHub, OOO models, and product documents as authorized by Esi.",
  );
  const [scopeNotes, setScopeNotes] = useState("");
  const [compensation, setCompensation] = useState(
    "Unpaid / limited voluntary assistance",
  );
  const [githubUsername, setGithubUsername] = useState("");
  const [lastSignUrl, setLastSignUrl] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/temp-engineers", { credentials: "include" });
      const json = (await res.json()) as {
        engineers?: EngineerRow[];
        error?: string;
        message?: string;
      };
      if (!res.ok) throw new Error(json.error ?? json.message ?? "Could not load");
      setRows(json.engineers ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setOkMsg(null);
    setLastSignUrl(null);
    try {
      const res = await fetch("/api/admin/temp-engineers", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "invite",
          name: name.trim(),
          email: email.trim(),
          access_end_at: accessEnd ? new Date(accessEnd).toISOString() : undefined,
          systems_in_scope: systems.trim(),
          scope_notes: scopeNotes.trim() || undefined,
          compensation_summary: compensation.trim(),
          github_username: githubUsername.trim() || undefined,
          send_email: true,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        message?: string;
        sign_url?: string;
        email_queued?: boolean;
        warning?: string;
      };
      if (!res.ok) throw new Error(json.error ?? json.message ?? "Invite failed");
      setLastSignUrl(json.sign_url ?? null);
      setOkMsg(
        json.email_queued
          ? `Invite sent to ${email.trim()}`
          : json.warning || `Invite ready for ${email.trim()} (copy sign link)`,
      );
      setName("");
      setEmail("");
      setGithubUsername("");
      void load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invite failed");
    } finally {
      setBusy(false);
    }
  }

  async function terminate(id: string) {
    const reason = window.prompt("Termination reason (optional)") ?? "";
    if (!window.confirm("Terminate this engineer access now?")) return;
    setBusy(true);
    setError(null);
    setOkMsg(null);
    try {
      const res = await fetch("/api/admin/temp-engineers", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "terminate", id, reason: reason || undefined }),
      });
      const json = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) throw new Error(json.error ?? json.message ?? "Terminate failed");
      setOkMsg("Access terminated. Revoke GitHub/docs manually if still open.");
      void load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terminate failed");
    } finally {
      setBusy(false);
    }
  }

  async function provision(
    id: string,
    patch: {
      github_provisioned?: boolean;
      docs_access_granted?: boolean;
      ooo_models_granted?: boolean;
    },
  ) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/temp-engineers", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "provision", id, ...patch }),
      });
      const json = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) throw new Error(json.error ?? json.message ?? "Update failed");
      void load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <section className="esi-admin__panel" aria-labelledby="temp-eng-about">
        <h2 id="temp-eng-about" className="esi-admin__panel-title">
          Temporary engineer agreements
        </h2>
        <p className="esi-admin__panel-note">
          Invite an outside engineer to sign in, read and accept the{" "}
          <Link href={TEMP_ENGINEER_AGREEMENT.href} target="_blank" rel="noreferrer">
            {TEMP_ENGINEER_AGREEMENT.shortTitle}
          </Link>{" "}
          (NDA + IP: Company owns what they see and everything they write or contribute; no use or
          sale), then get OOO models / GitHub / docs. They never get Admin OS. Download each signed
          PDF or all signed agreements at once. Signed in as {adminEmail}.
        </p>
        <p className="esi-admin__panel-note">
          Engineer portal (non-admin): <Link href="/engineer">/engineer</Link>
        </p>
      </section>

      <section className="esi-admin__panel" aria-labelledby="temp-eng-invite">
        <h2 id="temp-eng-invite" className="esi-admin__panel-title">
          Invite &amp; send sign link
        </h2>
        <form onSubmit={invite} className="esi-admin-finance__form">
          <label>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label>
            Access end
            <input
              type="datetime-local"
              value={accessEnd}
              onChange={(e) => setAccessEnd(e.target.value)}
            />
          </label>
          <label>
            GitHub username (optional)
            <input
              value={githubUsername}
              onChange={(e) => setGithubUsername(e.target.value)}
              placeholder="handle"
            />
          </label>
          <label>
            Engagement
            <input
              value={compensation}
              onChange={(e) => setCompensation(e.target.value)}
              placeholder="Unpaid / limited voluntary assistance"
            />
          </label>
          <label>
            Systems in scope
            <input value={systems} onChange={(e) => setSystems(e.target.value)} />
          </label>
          <label>
            Scope notes (optional)
            <input value={scopeNotes} onChange={(e) => setScopeNotes(e.target.value)} />
          </label>
          <button type="submit" className="esi-admin__btn" disabled={busy}>
            {busy ? "Working…" : "Invite & email sign link"}
          </button>
        </form>
        {error ? (
          <p
            className="esi-admin__panel-note"
            role="alert"
            style={{ color: "var(--esi-danger, #b33)" }}
          >
            {error}
          </p>
        ) : null}
        {okMsg ? (
          <p className="esi-admin__panel-note" role="status">
            {okMsg}
          </p>
        ) : null}
        {lastSignUrl ? (
          <p className="esi-admin__panel-note">
            Sign URL:{" "}
            <a href={lastSignUrl} target="_blank" rel="noreferrer">
              {lastSignUrl}
            </a>
          </p>
        ) : null}
      </section>

      <section className="esi-admin__panel" aria-labelledby="temp-eng-roster">
        <h2 id="temp-eng-roster" className="esi-admin__panel-title">
          Roster &amp; signatures
        </h2>
        <div
          style={{
            marginBottom: "0.75rem",
            display: "flex",
            flexWrap: "wrap",
            gap: "0.5rem",
            alignItems: "center",
          }}
        >
          <button
            type="button"
            className="esi-admin__btn"
            onClick={() => void load()}
            disabled={loading}
          >
            {loading ? "Loading…" : "Refresh"}
          </button>
          <a
            className="esi-admin__btn"
            href="/api/admin/temp-engineers/agreements-pdf"
            target="_blank"
            rel="noreferrer"
          >
            Download all signed agreements PDF
          </a>
        </div>
        <p className="esi-admin__panel-note" style={{ marginBottom: "0.75rem" }}>
          Per-person PDF anytime. &quot;Download all signed&quot; packs every engineer who has
          submitted a signature into one file.
        </p>
        {rows.length === 0 && !loading ? (
          <p className="esi-admin__panel-note">No temporary engineers yet.</p>
        ) : (
          <ul className="esi-admin-finance__ladder">
            {rows.map((row) => (
              <li key={row.id} style={{ marginBottom: "1rem" }}>
                <strong>
                  {row.name} · {row.email}
                </strong>
                <span>
                  <br />
                  Status: {row.status}
                  {row.access_end_at ? ` · ends ${formatWhen(row.access_end_at)}` : ""}
                  <br />
                  Contract:{" "}
                  {row.agreement_signed_at
                    ? `signed ${formatWhen(row.agreement_signed_at)}`
                    : "not signed"}
                  {" · "}
                  OOO models: {row.ooo_models_granted_at ? "granted" : "pending"}
                  <br />
                  GitHub:{" "}
                  {row.github_provisioned_at
                    ? `provisioned ${formatWhen(row.github_provisioned_at)}`
                    : "not provisioned"}
                  {row.github_username ? ` (@${row.github_username})` : ""}
                  {" · "}
                  Docs: {row.docs_access_granted_at ? "granted" : "pending"}
                  {row.terminated_at
                    ? ` · terminated ${formatWhen(row.terminated_at)}${
                        row.terminate_reason ? ` (${row.terminate_reason})` : ""
                      }`
                    : ""}
                </span>
                <div style={{ marginTop: "0.5rem", display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                  <a
                    className="esi-admin__btn"
                    href={`/api/admin/temp-engineers/${encodeURIComponent(row.id)}/agreement-pdf`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Download agreement PDF
                  </a>
                  {row.status !== "terminated" ? (
                    <>
                      <button
                        type="button"
                        className="esi-admin__btn"
                        disabled={busy}
                        onClick={() =>
                          void provision(row.id, {
                            ooo_models_granted: !row.ooo_models_granted_at,
                          })
                        }
                      >
                        {row.ooo_models_granted_at
                          ? "Revoke OOO models access"
                          : "Grant OOO models access"}
                      </button>
                      <button
                        type="button"
                        className="esi-admin__btn"
                        disabled={busy}
                        onClick={() =>
                          void provision(row.id, {
                            github_provisioned: !row.github_provisioned_at,
                          })
                        }
                      >
                        {row.github_provisioned_at ? "Clear GitHub mark" : "Mark GitHub provisioned"}
                      </button>
                      <button
                        type="button"
                        className="esi-admin__btn"
                        disabled={busy}
                        onClick={() =>
                          void provision(row.id, {
                            docs_access_granted: !row.docs_access_granted_at,
                          })
                        }
                      >
                        {row.docs_access_granted_at ? "Clear docs mark" : "Mark docs granted"}
                      </button>
                      <button
                        type="button"
                        className="esi-admin__btn"
                        disabled={busy}
                        onClick={() => void terminate(row.id)}
                      >
                        Terminate access
                      </button>
                    </>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
