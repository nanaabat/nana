"use client";

import Link from "next/link";
import { useCallback, useId, useState } from "react";
import { landingPricing } from "@/components/landing/landing-pricing";

type PlanIcon = (typeof landingPricing.plans)[number]["icon"];

function PlanGlyph({ kind }: { kind: PlanIcon }) {
  const stroke = "currentColor";
  const sw = 1.15;

  if (kind === "vault") {
    return (
      <svg viewBox="0 0 48 56" width="48" height="56" aria-hidden>
        <rect x="8" y="10" width="32" height="38" rx="4" fill="none" stroke={stroke} strokeWidth={sw} />
        <path d="M14 18 H34 M14 26 H28 M14 34 H32" stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
        <circle cx="24" cy="44" r="2.5" fill={stroke} />
      </svg>
    );
  }

  if (kind === "layers") {
    return (
      <svg viewBox="0 0 48 56" width="48" height="56" aria-hidden>
        <path d="M10 22 L24 14 L38 22 L24 30 Z" fill="none" stroke={stroke} strokeWidth={sw} />
        <path d="M10 32 L24 24 L38 32 L24 40 Z" fill="none" stroke={stroke} strokeWidth={sw} />
        <path d="M10 42 L24 34 L38 42 L24 50 Z" fill="none" stroke={stroke} strokeWidth={sw} />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 48 56" width="48" height="56" aria-hidden>
      <circle cx="24" cy="28" r="16" fill="none" stroke={stroke} strokeWidth={sw} />
      <circle cx="24" cy="28" r="10" fill="none" stroke={stroke} strokeWidth={sw} opacity="0.55" />
      <circle cx="24" cy="28" r="4" fill={stroke} />
      {Array.from({ length: 8 }, (_, i) => {
        const angle = (i * 360) / 8;
        const rad = (angle * Math.PI) / 180;
        const x1 = 24 + Math.cos(rad) * 12;
        const y1 = 28 + Math.sin(rad) * 12;
        const x2 = 24 + Math.cos(rad) * 16;
        const y2 = 28 + Math.sin(rad) * 16;
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={stroke} strokeWidth={sw} />;
      })}
      <line x1="24" y1="8" x2="24" y2="14" stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden className="esi-landing__pricing-check">
      <path
        d="M3.5 8.2 L6.4 11 L12.5 4.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

type LandingPricingProps = {
  /** Where plan CTAs link — defaults to /login; use #esi-login-heading on the login page. */
  ctaHref?: string;
};

export function LandingPricing({ ctaHref = "/login" }: LandingPricingProps) {
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const faqHeadingId = useId();

  const toggleFaq = useCallback((id: string) => {
    setOpenFaq((prev) => (prev === id ? null : id));
  }, []);

  return (
    <section className="esi-landing__pricing" id="pricing" aria-labelledby="esi-landing-pricing-title">
      <div className="esi-landing__pricing-inner mx-auto w-full max-w-6xl">
        <header className="esi-landing__pricing-header">
          <h2 id="esi-landing-pricing-title" className="esi-landing__pricing-title">
            {landingPricing.title}
          </h2>
          <p className="esi-landing__pricing-intro">{landingPricing.intro}</p>
        </header>

        <div className="esi-landing__pricing-grid" role="list">
          {landingPricing.plans.map((plan) => (
            <article key={plan.slug} className="esi-landing__pricing-card" role="listitem">
              <div className="esi-landing__pricing-card-icon" aria-hidden>
                <PlanGlyph kind={plan.icon} />
              </div>

              <h3 className="esi-landing__pricing-card-name">{plan.name}</h3>
              <p className="esi-landing__pricing-card-tagline">{plan.tagline}</p>

              <div className="esi-landing__pricing-card-price-block">
                <p className="esi-landing__pricing-card-price">{plan.price}</p>
                <p className="esi-landing__pricing-card-price-sub">{plan.priceSub}</p>
              </div>

              <Link href={ctaHref} className="esi-landing__pricing-cta">
                {landingPricing.ctaLabel}
              </Link>
              <p className="esi-landing__pricing-commitment">{landingPricing.commitment}</p>

              <div className="esi-landing__pricing-divider" aria-hidden />

              {plan.includesLabel ? (
                <p className="esi-landing__pricing-includes">{plan.includesLabel}</p>
              ) : null}

              <ul className="esi-landing__pricing-features">
                {plan.features.map((feature) => (
                  <li key={feature}>
                    <CheckIcon />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>

        <p className="esi-landing__pricing-disclaimer">{landingPricing.disclaimer}</p>

        <div className="esi-landing__pricing-faq" id="faq">
          <h3 id={faqHeadingId} className="esi-landing__pricing-faq-title">
            Frequently asked questions
          </h3>
          <div className="esi-landing__pricing-faq-list" role="list">
            {landingPricing.faq.map((item) => {
              const isOpen = openFaq === item.id;
              const panelId = `faq-panel-${item.id}`;
              const buttonId = `faq-button-${item.id}`;
              return (
                <div key={item.id} className="esi-landing__pricing-faq-item" role="listitem">
                  <button
                    type="button"
                    id={buttonId}
                    className="esi-landing__pricing-faq-trigger"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleFaq(item.id)}
                  >
                    <span>{item.question}</span>
                    <span className="esi-landing__pricing-faq-icon" aria-hidden>
                      {isOpen ? "−" : "+"}
                    </span>
                  </button>
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    className={`esi-landing__pricing-faq-panel${isOpen ? " is-open" : ""}`}
                    hidden={!isOpen}
                  >
                    <p>{item.answer}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
