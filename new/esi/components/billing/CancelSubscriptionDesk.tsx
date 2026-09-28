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

export function CancelSubscriptionDesk({ desk }: { desk: BillingDesk }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>(initialPhase(desk));
  const [error, setError] = useState<string | null>(null);
  const [until, setUntil] = useState<string | null>(desk.accessUntilLabel);
  const [detailsOpen, setDetailsOpen] = useState(true);

  async function submit(action: "cancel" | "resume") {
    setError(null);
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
      if (data.state === "ended") setPhase("ended");
      else if (data.state === "resumed") setPhase("resumed");
      else setPhase("scheduled");
      router.refresh();
    } catch {
      setPhase(initialPhase(desk));
      setError("Network error. Try again.");
    }
  }

  const showCancel = phase === "ready" && desk.canCancel;
  const showKeep = phase === "scheduled" || (phase === "ready" && desk.canResume);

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
              <p className="esi-cancel__price">{desk.priceWords}</p>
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
              ) : (
                <>
                  <p className="esi-cancel__meta">
                    {desk.nextBillingLabel
                      ? `Your next billing date is ${desk.nextBillingLabel}.`
                      : desk.renewSentence}
                  </p>
                  {desk.canCancel ? (
                    <p className="esi-cancel__meta">
                      {desk.complimentary
                        ? "Canceling ends this complimentary seat now."
                        : desk.accessUntilLabel
                          ? `Canceling stops the next charge. You keep access until ${desk.accessUntilLabel}.`
                          : "Canceling stops renewal on this plan."}
                    </p>
                  ) : null}
                </>
              )}
              {desk.estimateTotalLabel && phase !== "ended" && phase !== "scheduled" ? (
                <button
                  type="button"
                  className="esi-cancel__details-toggle"
                  aria-expanded={detailsOpen}
                  onClick={() => setDetailsOpen((open) => !open)}
                >
                  Your next estimated payment will be {desk.estimateTotalLabel}{" "}
                  <span>{detailsOpen ? "Hide details" : "Show details"}</span>
                </button>
              ) : null}
            </div>
            {showCancel ? (
              <button
                type="button"
                className="esi-cancel__outline"
                onClick={() => submit("cancel")}
              >
                Cancel subscription
              </button>
            ) : null}
            {showKeep ? (
              <button type="button" className="esi-cancel__outline" onClick={() => submit("resume")}>
                Keep plan
              </button>
            ) : null}
          </div>

          {phase === "working" ? <p className="esi-cancel__meta">Updating your plan...</p> : null}
          {error ? (
            <p className="esi-cancel__error" role="alert">
              {error}
            </p>
          ) : null}

          {detailsOpen && desk.estimateLines.length > 0 && phase !== "ended" && phase !== "scheduled" ? (
            <div className="esi-cancel__estimate">
              {desk.periodLabel ? <p className="esi-cancel__estimate-period">{desk.periodLabel}</p> : null}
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

          <section className="esi-cancel__block">
            <h2>Payment method</h2>
            {desk.payment ? (
              <p className="esi-cancel__method">
                <span>
                  {desk.payment.brand} ···· {desk.payment.last4}
                </span>
                <span className="esi-cancel__pill">Default</span>
              </p>
            ) : (
              <p className="esi-cancel__meta">No card on file.</p>
            )}
            {desk.hasPortal ? <PortalLink label="Update payment method" /> : null}
          </section>

          <section className="esi-cancel__block">
            <h2>Billing information</h2>
            <dl className="esi-cancel__facts">
              <div>
                <dt>Name</dt>
                <dd>{desk.billingName}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{desk.billingEmail}</dd>
              </div>
              <div>
                <dt>Billing address</dt>
                <dd>
                  {desk.billingLines.length > 0
                    ? desk.billingLines.map((line) => <span key={line}>{line}</span>)
                    : "No billing address yet."}
                </dd>
              </div>
            </dl>
            {desk.hasPortal ? <PortalLink label="Update information" /> : null}
          </section>

          <section className="esi-cancel__block">
            <h2>Invoice history</h2>
            {desk.invoices.length === 0 ? (
              <p className="esi-cancel__meta">No invoices yet.</p>
            ) : (
              <ul className="esi-cancel__invoices">
                {desk.invoices.map((invoice) => (
                  <li key={invoice.id}>
                    <span>{invoice.dateLabel}</span>
                    <span>{invoice.amountLabel}</span>
                    <span className={statusClass(invoice.status)}>{invoice.statusLabel}</span>
                    <span className="esi-cancel__invoice-desc">{invoice.description}</span>
                    {invoice.href ? (
                      <a href={invoice.href} target="_blank" rel="noreferrer">
                        View
                      </a>
                    ) : (
                      <span />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </section>
    </div>
  );
}

function PortalLink({ label }: { label: string }) {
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
    <p className="esi-cancel__portal">
      <button type="button" onClick={openPortal}>
        {label}
      </button>
      {error ? <span role="alert">{error}</span> : null}
    </p>
  );
}
