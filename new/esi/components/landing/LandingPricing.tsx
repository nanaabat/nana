"use client";

import { useCallback, useId, useState } from "react";
import { PricingTiers } from "@/components/pricing/PricingTiers";
import { pricingFaq, pricingPage } from "@/lib/pricing/tiers";

type LandingPricingProps = {
  isLoggedIn?: boolean;
  /** `auth` = scroll band below login; `page` = standalone /pricing; `choose` = post-signup */
  variant?: "auth" | "page" | "choose";
  needsOnboarding?: boolean;
};

export function LandingPricing({
  isLoggedIn = false,
  variant = "page",
  needsOnboarding = false,
}: LandingPricingProps) {
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const faqHeadingId = useId();
  const layoutClass =
    variant === "auth" || variant === "choose"
      ? "esi-pricing-layout esi-pricing-layout--auth"
      : "esi-pricing-layout";

  const toggleFaq = useCallback((id: string) => {
    setOpenFaq((prev) => (prev === id ? null : id));
  }, []);

  return (
    <section
      className={`esi-landing__pricing ${layoutClass}`}
      id="pricing"
      aria-labelledby="esi-landing-pricing-title"
    >
      <div className="esi-landing__pricing-inner mx-auto w-full max-w-7xl">
        <header className="esi-landing__pricing-header">
          {variant === "auth" ? (
            <p className="esi-pricing__eyebrow">Plans &amp; FAQ</p>
          ) : null}
          {variant === "choose" ? (
            <p className="esi-pricing__eyebrow">Your options</p>
          ) : null}
          <h2 id="esi-landing-pricing-title" className="esi-landing__pricing-title">
            {variant === "choose" ? "Plans" : pricingPage.title}
          </h2>
        </header>

        <PricingTiers
          isLoggedIn={isLoggedIn}
          variant={variant === "choose" ? "choose" : variant}
          needsOnboarding={needsOnboarding}
        />

        {variant !== "choose" ? (
          <div className="esi-landing__pricing-faq" id="faq">
            <h3 id={faqHeadingId} className="esi-landing__pricing-faq-title">
              Frequently asked questions
            </h3>
            <div className="esi-landing__pricing-faq-list" role="list">
              {pricingFaq.map((item) => {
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
        ) : null}
      </div>
    </section>
  );
}
