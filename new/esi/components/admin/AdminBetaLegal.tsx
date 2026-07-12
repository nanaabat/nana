"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { HEAD_LEAD_PAY_PER_RECRUIT } from "@/lib/beta/head-lead-program";
import {
  BETA_AGREEMENT,
  HEAD_LEAD_AGREEMENT,
  type BetaLegalDocId,
} from "@/lib/legal/beta-program-agreements";

type Props = {
  adminEmail: string;
};

type AcceptanceRow = {
  id: string;
  email: string | null;
  doc_slug: string;
  doc_version: string;
  source: string;
  accepted_at: string;
  ip: string | null;
};

const DOCS: {
  id: BetaLegalDocId;
  title: string;
  meta: string;
  href: string;
  when: string;
}[] = [
  {
    id: "beta_agreement",
    title: BETA_AGREEMENT.title,
    meta: BETA_AGREEMENT.meta,
    href: BETA_AGREEMENT.href,
    when: "Emailed with a personal sign link from Applications → Send agreement (before invite code).",
  },
  {
    id: "head_lead_agreement",
    title: HEAD_LEAD_AGREEMENT.title,
    meta: HEAD_LEAD_AGREEMENT.meta,
    href: HEAD_LEAD_AGREEMENT.href,
    when: "Emailed with a personal sign link after screening / before provision.",
  },
];

function formatWhen(iso: string): string {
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

export function AdminBetaLegal({ adminEmail }: Props) {
  const [doc, setDoc] = useState<BetaLegalDocId>("head_lead_agreement");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [cohortId, setCohortId] = useState("");
  const [payDollars, setPayDollars] = useState(String(HEAD_LEAD_PAY_PER_RECRUIT));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);
  const [acceptances, setAcceptances] = useState<AcceptanceRow[]>([]);
  const [acceptancesError, setAcceptancesError] = useState<string | null>(null);
  const [acceptancesLoading, setAcceptancesLoading] = useState(false);
  const [filterEmail, setFilterEmail] = useState("");

  const loadAcceptances = useCallback(async () => {
    setAcceptancesLoading(true);
    setAcceptancesError(null);
    try {
      const qs = new URLSearchParams({ limit: "80" });
      if (filterEmail.trim()) qs.set("email", filterEmail.trim());
      const res = await fetch(`/api/admin/legal-acceptances?${qs}`, {
        credentials: "include",
      });
      const json = (await res.json()) as {
        acceptances?: AcceptanceRow[];
        error?: string;
        message?: string;
      };
      if (!res.ok) throw new Error(json.error ?? json.message ?? "Could not load");
      setAcceptances(json.acceptances ?? []);
    } catch (err) {
      setAcceptancesError(err instanceof Error ? err.message : "Could not load");
    } finally {
      setAcceptancesLoading(false);
    }
  }, [filterEmail]);

  useEffect(() => {
    void loadAcceptances();
  }, [loadAcceptances]);

  async function sendContract(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setOkMsg(null);
    try {
      const pay = Number(payDollars);
      const res = await fetch("/api/admin/beta-legal/send", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doc,
          to: email.trim(),
          name: name.trim() || undefined,
          cohort_id: cohortId.trim() || undefined,
          pay_dollars:
            doc === "head_lead_agreement" && Number.isFinite(pay) && pay > 0
              ? pay
              : undefined,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        message?: string;
        email_id?: string;
        sign_url?: string;
      };
      if (!res.ok) {
        throw new Error(json.error ?? json.message ?? "Send failed");
      }
      setOkMsg(
        `Sent sign link to ${email.trim()}${json.email_id ? ` · ${json.email_id}` : ""}`,
      );
      setEmail("");
      setName("");
      void loadAcceptances();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Send failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <section className="esi-admin__panel" aria-labelledby="bp-legal-docs">
        <h2 id="bp-legal-docs" className="esi-admin__panel-title">
          Beta legal &amp; contracts
        </h2>
        <p className="esi-admin__panel-note">
          Invite-only contracts for the paid beta and Head Leads (not listed on the public legal
          hub). Full text is available to admins here and to invitees via their personal sign link.
          Every send includes an accept &amp; submit link so we keep a record. Signed in as{" "}
          {adminEmail}.
        </p>

        <ul className="esi-admin-finance__ladder" style={{ marginTop: "1rem" }}>
          {DOCS.map((d) => (
            <li key={d.id}>
              <strong>{d.title}</strong>
              <span>
                {" "}
                · {d.meta}
                <br />
                <span className="esi-admin__panel-note">{d.when}</span>
                {" · "}
                <Link href={d.href} target="_blank" rel="noreferrer">
                  Open page →
                </Link>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="esi-admin__panel" aria-labelledby="bp-legal-send">
        <h2 id="bp-legal-send" className="esi-admin__panel-title">
          Email agreement (sign link)
        </h2>
        <p className="esi-admin__panel-note">
          Creates or reuses their application/request row, emails a personal sign URL, and records
          acceptance when they submit.
        </p>

        <form onSubmit={sendContract} className="esi-admin-finance__form">
          <label>
            Document
            <select
              value={doc}
              onChange={(e) => setDoc(e.target.value as BetaLegalDocId)}
            >
              <option value="head_lead_agreement">{HEAD_LEAD_AGREEMENT.shortTitle}</option>
              <option value="beta_agreement">{BETA_AGREEMENT.shortTitle}</option>
            </select>
          </label>
          <label>
            Name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Their name"
              required={doc === "head_lead_agreement"}
            />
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
          {doc === "head_lead_agreement" ? (
            <>
              <label>
                Pay $ / managed tester / month
                <input
                  type="number"
                  min={0.01}
                  step={0.01}
                  value={payDollars}
                  onChange={(e) => setPayDollars(e.target.value)}
                  required
                />
              </label>
              <label>
                Cohort ID (optional)
                <input
                  value={cohortId}
                  onChange={(e) => setCohortId(e.target.value)}
                  placeholder="HBL-01"
                />
              </label>
            </>
          ) : null}
          <button type="submit" className="esi-admin__btn" disabled={busy}>
            {busy ? "Sending…" : "Send sign link"}
          </button>
        </form>

        {error ? (
          <p className="esi-admin__panel-note" role="alert" style={{ color: "var(--esi-danger, #b33)" }}>
            {error}
          </p>
        ) : null}
        {okMsg ? (
          <p className="esi-admin__panel-note" role="status">
            {okMsg}
          </p>
        ) : null}
      </section>

      <section className="esi-admin__panel" aria-labelledby="bp-legal-records">
        <h2 id="bp-legal-records" className="esi-admin__panel-title">
          Acceptance records
        </h2>
        <p className="esi-admin__panel-note">
          Per-person submissions (Terms, Privacy, Beta Agreement, Head Lead contract) with version
          and source.
        </p>
        <form
          className="esi-admin-finance__form"
          onSubmit={(e) => {
            e.preventDefault();
            void loadAcceptances();
          }}
          style={{ marginBottom: "0.75rem" }}
        >
          <label>
            Filter email
            <input
              type="email"
              value={filterEmail}
              onChange={(e) => setFilterEmail(e.target.value)}
              placeholder="optional"
            />
          </label>
          <button type="submit" className="esi-admin__btn" disabled={acceptancesLoading}>
            {acceptancesLoading ? "Loading…" : "Refresh"}
          </button>
        </form>
        {acceptancesError ? (
          <p className="esi-admin__panel-note" role="alert" style={{ color: "var(--esi-danger, #b33)" }}>
            {acceptancesError}
          </p>
        ) : null}
        {acceptances.length === 0 && !acceptancesLoading ? (
          <p className="esi-admin__panel-note">No acceptance records yet.</p>
        ) : (
          <ul className="esi-admin-finance__ladder">
            {acceptances.map((row) => (
              <li key={row.id}>
                <strong>{row.email || "—"}</strong>
                <span>
                  {" "}
                  · {row.doc_slug} v{row.doc_version} · {row.source} · {formatWhen(row.accepted_at)}
                  {row.ip ? ` · ${row.ip}` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
