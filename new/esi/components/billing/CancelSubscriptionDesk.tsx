"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EsiLogoMark } from "@/components/brand/EsiLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import type { BillingDesk, BillingInvoiceStatus } from "@/lib/billing/billing-desk";

type Phase = "ready" | "working" | "scheduled" | "ended" | "resumed";

function initialPhase(desk: BillingDesk): Phase {
  if (desk.cancelScheduled) return "scheduled";
  if (desk.ended) return "ended";
  return "ready";
}

function statusClass(status: BillingInvoiceStatus): string {
  if (status === "paid") return "esi-cancel__badge esi-cancel__badge--paid";
  if (status === "past_due" || status === "uncollectible") return "esi-cancel__badge esi-cancel__badge--due";
  return "esi-cancel__badge";
}

function portalDate(label: string): string {
  return label.replace(/ 0(\d),/, " $1,");
}

function portalMoney(label: string): string {
  const match = /^(-?)(\d[\d,]*\.\d{2}) USD$/.exec(label.trim());
  if (!match) return label;
  return `${match[1] ? "-" : ""}$${match[2]}`;
}

export function CancelSubscriptionDesk({ desk }: { desk: BillingDesk }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>(initialPhase(desk));
  const [busy, setBusy] = useState<"cancel" | "resume" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [until, setUntil] = useState<string | null>(desk.accessUntilLabel);
  const [detailsOpen, setDetailsOpen] = useState(true);

  async function submit(action: "cancel" | "resume") {
    setError(null);
    setBusy(action);
    setPhase("working");
    try {
      const res = await fetch("/api/billing/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json()) as { state?: string; error?: string; accessUntil?: string | null };
      if (!res.ok) {
        setPhase(initialPhase(desk));
        setBusy(null);
        setError(data.error ?? "Could not update this plan.");
        return;
      }
      if (data.accessUntil) {
        setUntil(
          new Date(data.accessUntil).toLocaleDateString("en-US", {
            month: "long",
            day: "numeric",
            year: "numeric",
            timeZone: "UTC",
          })
        );
      }
      setBusy(null);
      if (data.state === "ended") setPhase("ended");
      else if (data.state === "resumed") setPhase("resumed");
      else setPhase("scheduled");
      router.refresh();
    } catch {
      setPhase(initialPhase(desk));
      setBusy(null);
      setError("Network error. Try again.");
    }
  }

  const working = phase === "working";
  const showCancel =
    desk.canCancel && (phase === "ready" || phase === "resumed" || (working && busy === "cancel"));
  const showKeep =
    phase === "scheduled" || (phase === "ready" && desk.canResume) || (working && busy === "resume");
  const showEstimate = phase !== "ended" && phase !== "scheduled" && Boolean(desk.estimateTotalLabel);
  const showPayment = Boolean(desk.payment) || desk.hasPortal;
  const showBilling = Boolean(desk.billingName || desk.billingEmail || desk.billingLines.length || desk.hasPortal);

  const accessDate = until || desk.accessUntilLabel;
  const cancelConsequence = desk.complimentary
    ? "Canceling ends this complimentary seat now."
    : accessDate
      ? `Canceling stops the next charge. You keep access until ${accessDate}.`
      : "Canceling stops renewal on this plan.";

  return (
    <div className="esi-checkout-page esi-cancel-page">
      <section className="esi-checkout-split__summary" aria-label="Help">
        <div className="esi-cancel__summary">
          <div className="esi-checkout-split__topbar">
            <EsiHomeLink className="esi-checkout-split__mark" aria-label="Esi home">
              <EsiLogoMark size={22} />
            </EsiHomeLink>
          </div>
          <div className="esi-cancel__help-block">
            <p className="esi-cancel__help">
              Need help? Open{" "}
              <Link href="/docs">docs</Link> or email{" "}
              <a href="mailto:support@esi.design">support@esi.design</a>
            </p>
            <Link href="/account/plan" className="esi-cancel__return">
              ← Return to Billing
            </Link>
          </div>
        </div>
      </section>

      <section className="esi-checkout-split__payment" aria-label="Subscription">
        <div className="esi-cancel__payment">
          <div className="esi-cancel__subhead">
            <div>
              <p className="esi-cancel__kicker">Current subscription</p>
              <h1 className="esi-cancel__plan">{desk.planLabel}</h1>
              {desk.priceWords ? <p className="esi-cancel__price">{desk.priceWords}</p> : null}
              {phase === "ended" ? (
                <p className="esi-cancel__meta">This plan is canceled. It will not renew.</p>
              ) : phase === "resumed" ? (
                <p className="esi-cancel__meta">
                  {until ? `Your next billing date is ${until}.` : "This plan will keep renewing."}
                </p>
              ) : phase === "scheduled" ? (
                <p className="esi-cancel__meta">
                  {until
                    ? `Canceled. You keep access until ${until}, then it ends.`
                    : "Canceled. This plan will not renew."}
                </p>
              ) : desk.complimentary ? (
                <p className="esi-cancel__meta">
                  {desk.accessUntilLabel
                    ? `This complimentary seat runs through ${desk.accessUntilLabel}.`
                    : "This complimentary seat is not billed."}
                </p>
              ) : (
                <p className="esi-cancel__meta">
                  {desk.nextBillingLabel
                    ? `Your next billing date is ${desk.nextBillingLabel}.`
                    : desk.renewSentence}
                </p>
              )}
              {showCancel ? <p className="esi-cancel__meta">{cancelConsequence}</p> : null}
              {showEstimate && desk.estimateLines.length > 0 ? (
                <button
                  type="button"
                  className="esi-cancel__details-toggle"
                  aria-expanded={detailsOpen}
                  onClick={() => setDetailsOpen((open) => !open)}
                >
                  Your next estimated payment will be {desk.estimateTotalLabel}{" "}
                  <span>
                    {detailsOpen ? "Hide details" : "Show details"}
                    <i
                      className={detailsOpen ? "esi-cancel__caret is-open" : "esi-cancel__caret"}
                      aria-hidden="true"
                    />
                  </span>
                </button>
              ) : showEstimate ? (
                <p className="esi-cancel__meta">
                  Your next estimated payment will be {desk.estimateTotalLabel}.
                </p>
              ) : null}
            </div>
            {showCancel ? (
              <button
                type="button"
                className="esi-cancel__outline"
                disabled={working}
                onClick={() => submit("cancel")}
              >
                {working ? "Canceling..." : "Cancel subscription"}
              </button>
            ) : null}
            {showKeep ? (
              <button
                type="button"
                className="esi-cancel__outline"
                disabled={working}
                onClick={() => submit("resume")}
              >
                {working ? "Updating..." : "Keep plan"}
              </button>
            ) : null}
          </div>

          {error ? (
            <p className="esi-cancel__error" role="alert">
              {error}
            </p>
          ) : null}

          {showEstimate && detailsOpen && desk.estimateLines.length > 0 ? (
            <div className="esi-cancel__estimate">
              {desk.estimatePeriodLabel ? (
                <p className="esi-cancel__estimate-period">{desk.estimatePeriodLabel}</p>
              ) : null}
              <dl>
                {desk.estimateLines.map((line, index) => (
                  <div key={`${line.label}-${index}`}>
                    <dt>{line.label}</dt>
                    <dd>{line.amountLabel}</dd>
                  </div>
                ))}
                {desk.estimateTotalLabel ? (
                  <div className="esi-cancel__estimate-total">
                    <dt>Total</dt>
                    <dd>{desk.estimateTotalLabel}</dd>
                  </div>
                ) : null}
              </dl>
            </div>
          ) : null}

          {showPayment ? (
            <section className="esi-cancel__block">
              <h2>Payment method</h2>
              {desk.payment ? (
                <div className="esi-cancel__method">
                  <div>
                    <p className="esi-cancel__method-name">
                      {desk.payment.brand}
                      {desk.payment.last4 ? ` ···· ${desk.payment.last4}` : ""}
                    </p>
                    {desk.payment.link ? <p className="esi-cancel__linkmark">Link</p> : null}
                  </div>
                  <div className="esi-cancel__method-actions">
                    <span className="esi-cancel__pill">Default</span>
                    {desk.hasPortal ? <PortalButton label="Manage" className="esi-cancel__manage" /> : null}
                  </div>
                </div>
              ) : null}
              {desk.hasPortal ? (
                <PortalButton label="+ Add payment method" className="esi-cancel__add" />
              ) : null}
            </section>
          ) : null}

          {showBilling ? (
            <section className="esi-cancel__block">
              <h2>Billing information</h2>
              <dl className="esi-cancel__facts">
                {desk.billingName ? (
                  <div>
                    <dt>Name</dt>
                    <dd>{desk.billingName}</dd>
                  </div>
                ) : null}
                {desk.billingEmail ? (
                  <div>
                    <dt>Email</dt>
                    <dd>{desk.billingEmail}</dd>
                  </div>
                ) : null}
                {desk.billingLines.length > 0 ? (
                  <div>
                    <dt>Billing address</dt>
                    <dd>
                      {desk.billingLines.map((line) => (
                        <span key={line}>{line}</span>
                      ))}
                    </dd>
                  </div>
                ) : null}
              </dl>
              {desk.hasPortal ? <PortalButton label="Update information" className="esi-cancel__portal" /> : null}
            </section>
          ) : null}

          {desk.invoices.length > 0 ? (
            <section className="esi-cancel__block">
              <h2>Invoice history</h2>
              <ul className="esi-cancel__invoices">
                {desk.invoices.map((invoice) => (
                  <li key={invoice.id}>
                    <span>{portalDate(invoice.dateLabel)}</span>
                    <span>{portalMoney(invoice.amountLabel)}</span>
                    <span className={statusClass(invoice.status)}>{invoice.statusLabel}</span>
                    {invoice.href ? (
                      <a
                        className="esi-cancel__invoice-desc"
                        href={invoice.href}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {invoice.description}
                      </a>
                    ) : (
                      <span className="esi-cancel__invoice-desc">{invoice.description}</span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function PortalButton({ label, className }: { label: string; className: string }) {
  const [error, setError] = useState<string | null>(null);

  async function openPortal() {
    setError(null);
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error ?? "Could not open billing portal");
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("Network error. Try again.");
    }
  }

  return (
    <span className={className}>
      <button type="button" onClick={openPortal}>
        {label}
      </button>
      {error ? <span role="alert">{error}</span> : null}
    </span>
  );
}
