"use client";

import { useState } from "react";
import Link from "next/link";
import type { BillingDesk, BillingInvoiceStatus } from "@/lib/billing/billing-desk";

type Props = {
  desk: BillingDesk;
  checkoutSuccess?: boolean;
};

function statusClass(status: BillingInvoiceStatus): string {
  if (status === "paid") return "esi-bill__status esi-bill__status--paid";
  if (status === "past_due" || status === "uncollectible") return "esi-bill__status esi-bill__status--due";
  return "esi-bill__status";
}

export function BillingInvoices({ desk, checkoutSuccess = false }: Props) {
  const [portalError, setPortalError] = useState<string | null>(null);
  const [portalLoading, setPortalLoading] = useState(false);
  const unpaid = desk.invoices.some(
    (invoice) =>
      invoice.status === "open" || invoice.status === "past_due" || invoice.status === "uncollectible"
  );

  async function openPortal() {
    setPortalError(null);
    setPortalLoading(true);
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setPortalError(data.error ?? "Could not open billing portal");
        return;
      }
      window.location.href = data.url;
    } catch {
      setPortalError("Network error. Try again.");
    } finally {
      setPortalLoading(false);
    }
  }

  return (
    <div className="esi-dash esi-bill">
      <header className="esi-dash__head">
        <h1 className="esi-dash__title">Billing &amp; Invoices</h1>
      </header>

      {checkoutSuccess ? (
        <p className="esi-bill__notice" role="status">
          Payment received. This plan is active on the account.
        </p>
      ) : null}

      <section className="esi-bill__card">
        <h2 className="esi-bill__plan-title">
          {desk.planLabel}
          {desk.priceLabel ? <span className="esi-bill__plan-price"> {desk.priceLabel}</span> : null}
        </h2>
        <p className="esi-bill__muted">{desk.planDescription}</p>
        <p className="esi-bill__muted">{desk.renewSentence}</p>
      </section>

      <section className="esi-bill__card">
        <div className="esi-bill__split">
          <div>
            <h2 className="esi-bill__section-title">Payment</h2>
            <p className="esi-bill__muted">Update your payment details</p>
            {portalError ? (
              <p className="esi-bill__error" role="alert">
                {portalError}
              </p>
            ) : null}
          </div>
          {desk.hasPortal ? (
            <button type="button" className="esi-dash__btn" onClick={openPortal} disabled={portalLoading}>
              {portalLoading ? "Opening..." : "Manage in Stripe"}
            </button>
          ) : null}
        </div>
      </section>

      <section className="esi-bill__card">
        <div className="esi-bill__section-head">
          <h2 className="esi-bill__section-title">Included Usage</h2>
          {desk.periodLabel ? <p className="esi-bill__muted">{desk.periodLabel}</p> : null}
        </div>
        <div className="esi-bill__table-wrap">
          <table className="esi-dash__table esi-bill__table">
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col">Mnems</th>
                <th scope="col">Usage</th>
              </tr>
            </thead>
            <tbody>
              {desk.usageRows.map((row) => (
                <tr key={row.item} className={row.depth === 0 ? "esi-bill__row--parent" : "esi-bill__row--child"}>
                  <th scope="row">{row.item}</th>
                  <td>{row.mnems}</td>
                  <td>{row.usage}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {desk.onDemand ? (
        <section className="esi-bill__card">
          <div className="esi-bill__section-head">
            <h2 className="esi-bill__section-title">On-Demand Usage</h2>
            {desk.onDemand.periodLabel ? <p className="esi-bill__muted">{desk.onDemand.periodLabel}</p> : null}
          </div>
          <div className="esi-bill__table-wrap">
            <table className="esi-dash__table esi-bill__table">
              <thead>
                <tr>
                  <th scope="col">Type</th>
                  <th scope="col">Mnems</th>
                </tr>
              </thead>
              <tbody>
                {desk.onDemand.rows.map((row) => (
                  <tr key={row.type}>
                    <th scope="row">{row.type}</th>
                    <td>{row.mnems}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {unpaid ? (
        <p className="esi-bill__unpaid" role="status">
          You may have an unpaid invoice. Please check your billing settings.
        </p>
      ) : null}

      <section className="esi-bill__card">
        <div className="esi-bill__section-head">
          <h2 className="esi-bill__section-title">Invoices</h2>
        </div>
        {desk.invoices.length === 0 ? (
          <p className="esi-bill__muted">No invoices yet.</p>
        ) : (
          <div className="esi-bill__table-wrap">
            <table className="esi-dash__table esi-bill__table esi-bill__table--invoices">
              <thead>
                <tr>
                  <th scope="col">Date (UTC)</th>
                  <th scope="col">Description</th>
                  <th scope="col">Status</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Invoice</th>
                </tr>
              </thead>
              <tbody>
                {desk.invoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td>{invoice.dateLabel}</td>
                    <td>{invoice.description}</td>
                    <td>
                      <span className={statusClass(invoice.status)}>{invoice.statusLabel}</span>
                    </td>
                    <td>{invoice.amountLabel}</td>
                    <td>
                      {invoice.href ? (
                        <a href={invoice.href} target="_blank" rel="noreferrer">
                          View
                        </a>
                      ) : (
                        <span className="esi-bill__muted">Unavailable</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {desk.active || desk.canCancel || desk.cancelScheduled || desk.ended ? (
        <section className="esi-bill__card esi-bill__card--cancel">
          <div className="esi-bill__split">
            <div>
              <h2 className="esi-bill__section-title">Cancel</h2>
              <p className="esi-bill__muted">
                {desk.cancelScheduled
                  ? desk.renewSentence
                  : desk.ended
                    ? "This plan is already canceled."
                    : "We'll be sad to see you go."}
              </p>
            </div>
            {desk.canCancel ? (
              <Link href="/account/plan/cancel" className="esi-dash__btn esi-bill__cancel">
                Cancel
              </Link>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}
