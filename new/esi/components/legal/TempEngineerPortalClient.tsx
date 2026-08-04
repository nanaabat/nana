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
  oooModelsGranted: boolean;
  agreementHref: string;
  signHref?: string | null;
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
      label: "Contract",
      status: contractSigned ? "Signed" : "Needs signature",
      detail: contractSigned
        ? `Signed ${formatWhen(props.signedAt)}`
        : "Sign the temporary engineer agreement to continue",
      href: props.signHref || props.agreementHref,
      hrefLabel: contractSigned ? "Read agreement →" : "Sign agreement →",
    },
    {
      label: "OOO models",
      status: props.oooModelsGranted
        ? "Granted"
        : contractSigned
          ? "Pending admin grant"
          : "After contract",
      detail: props.oooModelsGranted
        ? "You can use authorized OOO models for this engagement"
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
          Your engagement checklist. Contract first, then OOO models, GitHub, and documents as an
          admin grants them. Access is revoked when the engagement ends.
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

      {!props.live ? (
        <section className="esi-admin__panel">
          <h2 className="esi-admin__panel-title">Access not active yet</h2>
          <p className="esi-admin__panel-note">
            {props.status === "invited"
              ? "Sign the contract above to unlock provisioning for OOO models, GitHub, and documents."
              : "Your temporary access is not currently live. Contact the Esi admin who invited you if you need an extension."}
          </p>
          {props.status === "invited" && props.signHref ? (
            <p style={{ marginTop: "0.75rem" }}>
              <Link href={props.signHref} className="esi-admin__btn">
                Review &amp; sign contract →
              </Link>
            </p>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
