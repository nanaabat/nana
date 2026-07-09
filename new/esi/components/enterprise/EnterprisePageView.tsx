import Link from "next/link";
import {
  enterpriseChapters,
  enterpriseClosing,
  enterpriseHero,
  enterprisePillars,
} from "@/lib/enterprise/enterprise-content";

export function EnterprisePageView() {
  return (
    <>
      <div className="esi-enterprise-hero-grid">
        <div className="esi-enterprise-hero-grid__copy">
          <h1 className="esi-enterprise-hero-grid__line">{enterpriseHero.line}</h1>
          <p className="esi-enterprise-hero-grid__body">{enterpriseHero.body}</p>
          <p className="esi-enterprise-hero-grid__body">{enterpriseHero.closing}</p>
          <p className="esi-enterprise-hero-grid__invite">{enterpriseHero.invite}</p>
          <a href="#enterprise-story" className="esi-enterprise-hero-grid__cta">
            Read the story
            <span aria-hidden> →</span>
          </a>
        </div>
        <div className="esi-enterprise-hero-grid__visual" aria-hidden>
          <div className="esi-enterprise-hero-grid__visual-frame">
            <div className="esi-enterprise-hero-grid__visual-chrome">
              <span />
              <span />
              <span />
            </div>
            <div className="esi-enterprise-hero-grid__visual-tabs">
              <span>Studio A</span>
              <span>Studio B</span>
              <span className="is-active">Campus</span>
            </div>
            <div className="esi-enterprise-hero-grid__visual-lines">
              <span />
              <span />
              <span />
            </div>
            <p className="esi-enterprise-hero-grid__visual-caption">{enterpriseHero.visualCaption}</p>
          </div>
        </div>
      </div>

      <section
        id="enterprise-story"
        className="esi-enterprise-story"
        aria-labelledby="enterprise-story-heading"
      >
        <h2 id="enterprise-story-heading" className="esi-enterprise-story__title">
          The organization deserves a timeline
        </h2>
        <ol className="esi-enterprise-story__list">
          {enterpriseChapters.map((chapter, index) => (
            <li key={chapter.id} className="esi-enterprise-story__item">
              <span className="esi-enterprise-story__index" aria-hidden>
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className="esi-enterprise-story__copy">
                <h3 className="esi-enterprise-story__item-title">{chapter.title}</h3>
                <p className="esi-enterprise-story__item-body">{chapter.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="esi-enterprise-pillars" aria-labelledby="enterprise-pillars-heading">
        <h2 id="enterprise-pillars-heading" className="esi-enterprise-pillars__title">
          What Enterprise holds
        </h2>
        <ul className="esi-enterprise-pillars__list">
          {enterprisePillars.map((pillar) => (
            <li key={pillar.id}>
              <div className="esi-enterprise-pillar-row">
                <span className="esi-enterprise-pillar-row__copy">
                  <span className="esi-enterprise-pillar-row__title">{pillar.title}</span>
                  <span className="esi-enterprise-pillar-row__body">{pillar.body}</span>
                </span>
                <Link href={pillar.linkHref} className="esi-enterprise-pillar-row__link">
                  {pillar.linkLabel}
                  <span aria-hidden> →</span>
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="esi-enterprise-close" aria-labelledby="enterprise-close-heading">
        <h2 id="enterprise-close-heading" className="esi-enterprise-close__title">
          {enterpriseClosing.title}
        </h2>
        <p className="esi-enterprise-close__body">{enterpriseClosing.body}</p>
        <div className="esi-enterprise-close__ctas">
          <Link href={enterpriseClosing.primaryCta.href} className="esi-enterprise-close__cta">
            {enterpriseClosing.primaryCta.label}
          </Link>
          <Link href={enterpriseClosing.secondaryCta.href} className="esi-enterprise-close__cta-ghost">
            {enterpriseClosing.secondaryCta.label}
            <span aria-hidden> →</span>
          </Link>
        </div>
      </section>
    </>
  );
}
