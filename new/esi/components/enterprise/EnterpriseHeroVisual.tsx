"use client";

import { enterpriseHero } from "@/lib/enterprise/enterprise-content";

export function EnterpriseHeroVisual() {
  return (
    <div className="esi-enterprise-hero-grid__visual" aria-hidden>
      <div className="esi-enterprise-hero-grid__visual-frame">
        <p className="esi-enterprise-hero-grid__visual-text">
          {enterpriseHero.visualCaption}
        </p>
      </div>
    </div>
  );
}
