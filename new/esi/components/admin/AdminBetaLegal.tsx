"use client";

import Link from "next/link";
import { useState } from "react";
import {
  BETA_AGREEMENT,
  HEAD_LEAD_AGREEMENT,
  type BetaLegalDocId,
} from "@/lib/legal/beta-program-agreements";

type Props = {
  adminEmail: string;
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
    when: "Sent automatically when you accept a beta applicant (with their invite code).",
  },
  {
    id: "head_lead_agreement",
    title: HEAD_LEAD_AGREEMENT.title,
    meta: HEAD_LEAD_AGREEMENT.meta,
    href: HEAD_LEAD_AGREEMENT.href,
    when: "Sent automatically when you add a Head Lead to the roster (Create lead).",
  },
];

export function AdminBetaLegal({ adminEmail }: Props) {
  const [doc, setDoc] = useState<BetaLegalDocId>("head_lead_agreement");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [cohortId, setCohortId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  async function sendContract(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setOkMsg(null);
    try {
      const res = await fetch("/api/admin/beta-legal/send", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doc,
          to: email.trim(),
          name: name.trim() || undefined,
          cohort_id: cohortId.trim() || undefined,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        message?: string;
        email_id?: string;
      };
      if (!res.ok) {
        throw new Error(json.error ?? json.message ?? "Send failed");
      }
      setOkMsg(`Sent to ${email.trim()}${json.email_id ? ` · ${json.email_id}` : ""}`);
      setEmail("");
      setName("");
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
          Strong confidentiality and trade-secret language covers product details that may not be
          patentable. Signed-onboarding emails go out when you send an agreement — or send manually
          below. Signed in as {adminEmail}.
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
          Email agreement
        </h2>
        <p className="esi-admin__panel-note">
          Use when you agree to have someone on board and need to resend, or send before roster
          create. Sent via Resend from your configured ESI_EMAIL_FROM.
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
            <label>
              Cohort ID (optional)
              <input
                value={cohortId}
                onChange={(e) => setCohortId(e.target.value)}
                placeholder="HBL-01"
              />
            </label>
          ) : null}
          <button type="submit" className="esi-admin__btn" disabled={busy}>
            {busy ? "Sending…" : "Send by email"}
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
    </div>
  );
}
