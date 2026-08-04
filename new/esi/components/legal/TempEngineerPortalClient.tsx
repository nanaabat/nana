"use client";

import Link from "next/link";
import { TempEngineerAgreementBody } from "@/components/legal/TempEngineerAgreementBody";
import { TempEngineerSignClient } from "@/components/legal/TempEngineerSignClient";
import { TEMP_ENGINEER_AGREEMENT } from "@/lib/legal/beta-program-agreements";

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
  oooModelsGranted: boolean;
  agreementHref: string;
  signToken?: string | null;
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

type AccessItem = {
  label: string;
  status: string;
  detail?: string | null;
  href?: string | null;
  hrefLabel?: string;
};

export function TempEngineerPortalClient(props: TempEngineerPortalProps) {
  const contractSigned = Boolean(props.signedAt) && props.status === "active";
  const accessItems: AccessItem[] = [
    {
      label: "Contract / NDA",
      status: contractSigned ? "Signed" : "Needs signature",
      detail: contractSigned
        ? `Signed ${formatWhen(props.signedAt)} · IP and confidentiality bind you`
        : "Read and sign below. Company owns IP; you may not use or sell what we show you.",
      href: "#agreement",
      hrefLabel: contractSigned ? "Jump to agreement →" : "Read & sign below →",
    },
    {
      label: "OOO models",
      status: props.oooModelsGranted
        ? "Granted"
        : contractSigned
          ? "Pending admin grant"
          : "After contract",
      detail: props.oooModelsGranted
        ? "Authorized OOO model access for this engagement only"
        : "Echo / OOO model access is provisioned by an Esi admin after you sign",
      href: props.oooModelsGranted ? "/echo" : null,
      hrefLabel: "Open OOO models →",
    },
    {
      label: "GitHub",
      status: props.githubProvisioned
        ? "Provisioned"
        : contractSigned
          ? "Pending admin invite"
          : "After contract",
      detail: props.githubUsername
        ? `@${props.githubUsername}`
        : "Repo access for code and reviews",
    },
    {
      label: "Documents",
      status: props.docsAccessGranted
        ? "Granted"
        : contractSigned
          ? "Pending admin grant"
          : "After contract",
      detail: "Internal product docs and materials for the engagement",
      href: "/docs",
      hrefLabel: "Open /docs →",
    },
  ];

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
            <strong>Access end</strong>
            <span> · {formatWhen(props.accessEndAt)}</span>
          </li>
          <li>
            <strong>In scope</strong>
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
        <h2 className="esi-admin__panel-title">What you need access to</h2>
        <p className="esi-admin__panel-note">
          Contract / NDA first (Esi owns what we show and everything you write or contribute; no use
          or sale). Then OOO models, GitHub, and documents as an admin grants them.
        </p>
        <ul className="esi-admin-finance__ladder" style={{ marginTop: "1rem" }}>
          {accessItems.map((item) => (
            <li key={item.label} style={{ marginBottom: "0.85rem" }}>
              <strong>{item.label}</strong>
              <span>
                {" "}
                · {item.status}
                {item.detail ? (
                  <>
                    <br />
                    <span className="esi-admin__panel-note">{item.detail}</span>
                  </>
                ) : null}
                {item.href ? (
                  <>
                    <br />
                    <Link href={item.href}>{item.hrefLabel || "Open →"}</Link>
                  </>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="esi-admin__panel" id="agreement">
        <h2 className="esi-admin__panel-title">{TEMP_ENGINEER_AGREEMENT.shortTitle}</h2>
        <p className="esi-admin__panel-note">
          Version {TEMP_ENGINEER_AGREEMENT.version}. Read the full text here, then accept below if
          you have not signed yet.
        </p>
        <div className="esi-careers-role__prose" style={{ marginTop: "1rem" }}>
          <TempEngineerAgreementBody />
        </div>
        {!contractSigned && props.signToken ? (
          <div className="esi-legal-accept-block" style={{ marginTop: "1.25rem" }}>
            <TempEngineerSignClient token={props.signToken} embedded />
          </div>
        ) : null}
        {!contractSigned && !props.signToken ? (
          <p className="esi-admin__panel-note" style={{ marginTop: "1rem" }}>
            Ask the Esi admin to resend your personal sign link, or open{" "}
            <Link href={props.agreementHref}>the agreement page</Link> from your invite email.
          </p>
        ) : null}
        {contractSigned ? (
          <p className="esi-admin__panel-note" style={{ marginTop: "1rem" }} role="status">
            You signed on {formatWhen(props.signedAt)}. Your NDA and IP assignment remain in force.
            An Esi admin can download the signed PDF packet from Legal.
          </p>
        ) : null}
      </section>
    </div>
  );
}
