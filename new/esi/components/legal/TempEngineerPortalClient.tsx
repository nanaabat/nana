"use client";

import Link from "next/link";

export type TempEngineerPortalProps = {
  email: string;
  name: string;
  status: string;
  live: boolean;
  signedAt: string | null;
  accessEndAt: string | null;
  systemsInScope: string;
  scopeNotes: string | null;
  githubUsername: string | null;
  githubProvisioned: boolean;
  docsAccessGranted: boolean;
  agreementHref: string;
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

export function TempEngineerPortalClient(props: TempEngineerPortalProps) {
  return (
    <div className="esi-admin" style={{ padding: "1rem 0 3rem" }}>
      <section className="esi-admin__panel">
        <h1 className="esi-admin__panel-title">Temporary engineer access</h1>
        <p className="esi-admin__panel-note">
          Signed in as <strong>{props.email}</strong>
          {props.name ? ` (${props.name})` : ""}. This portal is not Admin OS. You cannot open
          company admin tools from here.
        </p>
        <ul className="esi-admin-finance__ladder" style={{ marginTop: "1rem" }}>
          <li>
            <strong>Status</strong>
            <span>
              {" "}
              · {props.status}
              {props.live ? " · access live" : " · access not live"}
            </span>
          </li>
          <li>
            <strong>Signed</strong>
            <span> · {formatWhen(props.signedAt)}</span>
          </li>
          <li>
            <strong>Access end</strong>
            <span> · {formatWhen(props.accessEndAt)}</span>
          </li>
          <li>
            <strong>Systems in scope</strong>
            <span> · {props.systemsInScope}</span>
          </li>
          {props.scopeNotes ? (
            <li>
              <strong>Notes</strong>
              <span> · {props.scopeNotes}</span>
            </li>
          ) : null}
        </ul>
      </section>

      <section className="esi-admin__panel">
        <h2 className="esi-admin__panel-title">GitHub &amp; documents</h2>
        <p className="esi-admin__panel-note">
          After you sign, an Esi admin provisions GitHub and document access. When access ends or is
          terminated, those invites are revoked.
        </p>
        <ul className="esi-admin-finance__ladder">
          <li>
            <strong>GitHub</strong>
            <span>
              {" "}
              ·{" "}
              {props.githubProvisioned
                ? "Provisioned"
                : "Pending admin invite"}
              {props.githubUsername ? ` · @${props.githubUsername}` : ""}
            </span>
          </li>
          <li>
            <strong>Documents</strong>
            <span>
              {" "}
              · {props.docsAccessGranted ? "Granted" : "Pending admin grant"}
            </span>
          </li>
          <li>
            <strong>Public product docs</strong>
            <span>
              {" "}
              · <Link href="/docs">Open /docs →</Link>
            </span>
          </li>
          <li>
            <strong>Agreement</strong>
            <span>
              {" "}
              · <Link href={props.agreementHref}>Read signed agreement →</Link>
            </span>
          </li>
        </ul>
      </section>

      {!props.live ? (
        <section className="esi-admin__panel">
          <h2 className="esi-admin__panel-title">Access not active</h2>
          <p className="esi-admin__panel-note">
            {props.status === "invited"
              ? "Sign the agreement from your email link to unlock access status."
              : "Your temporary access is not currently live. Contact the Esi admin who invited you if you need an extension."}
          </p>
        </section>
      ) : null}
    </div>
  );
}
