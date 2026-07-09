import Link from "next/link";
import { ProductMockup } from "@/components/product/ProductMockup";
import type { ProductPageData } from "@/lib/product/product-pages";
import { productNavLinks } from "@/lib/nav/site-nav";

type Props = {
  product: ProductPageData;
};

function tabActive(href: string, slug: string): boolean {
  if (href === `/product/${slug}`) return true;
  if (slug === "enterprise" && href === "/enterprise") return true;
  return false;
}

export function ProductPageView({ product }: Props) {
  return (
    <main className="esi-product-page">
      <nav className="esi-product-page__tabs" aria-label="Products">
        {productNavLinks.map((link) => {
          const active = tabActive(link.href, product.slug);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`esi-product-page__tab${active ? " is-active" : ""}`}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>

      <section className="esi-product-hero" aria-labelledby="product-hero-heading">
        <p className="esi-product-hero__eyebrow">{product.eyebrow}</p>
        <h1 id="product-hero-heading" className="esi-product-hero__title">
          {product.headline}
        </h1>
        <p className="esi-product-hero__sub">{product.subhead}</p>
        <div className="esi-product-hero__ctas">
          <Link href={product.primaryCta.href} className="esi-product-hero__cta">
            {product.primaryCta.label}
          </Link>
          {product.secondaryCta ? (
            <Link href={product.secondaryCta.href} className="esi-product-hero__cta-ghost">
              {product.secondaryCta.label}
            </Link>
          ) : null}
        </div>
        <div className="esi-product-hero__stage">
          <ProductMockup id={product.heroMockup} className="esi-product-mock--hero" />
        </div>
      </section>

      <section className="esi-product-band" aria-labelledby="product-surfaces-heading">
        <header className="esi-product-band__head">
          <h2 id="product-surfaces-heading">{product.surfacesHeading}</h2>
          <p>{product.surfacesSub}</p>
        </header>
        <div className="esi-product-grid esi-product-grid--3">
          {product.surfaces.map((s) => (
            <article key={s.id} className="esi-product-card">
              <h3>{s.title}</h3>
              <p>{s.body}</p>
              <Link href={s.linkHref} className="esi-product-card__link">
                {s.linkLabel} →
              </Link>
              <ProductMockup id={s.mockup} />
            </article>
          ))}
        </div>
      </section>

      <section className="esi-product-band" aria-labelledby="product-features-heading">
        <header className="esi-product-band__head">
          <h2 id="product-features-heading">{product.understandHeading}</h2>
          <p>{product.understandSub}</p>
        </header>
        <div className="esi-product-grid esi-product-grid--3">
          {product.features.map((f) => (
            <article key={f.id} className="esi-product-card">
              <h3>{f.title}</h3>
              <p>{f.body}</p>
              <Link href={f.linkHref} className="esi-product-card__link">
                {f.linkLabel} →
              </Link>
              <ProductMockup id={f.mockup} />
            </article>
          ))}
        </div>
      </section>

      <section className="esi-product-band" aria-labelledby="product-lifecycle-heading">
        <header className="esi-product-band__head">
          <h2 id="product-lifecycle-heading">{product.lifecycleHeading}</h2>
          <p>{product.lifecycleSub}</p>
        </header>
        <div className="esi-product-grid esi-product-grid--3">
          {product.lifecycle.map((f) => (
            <article key={f.id} className="esi-product-card">
              <h3>{f.title}</h3>
              <p>{f.body}</p>
              <Link href={f.linkHref} className="esi-product-card__link">
                {f.linkLabel} →
              </Link>
              <ProductMockup id={f.mockup} />
            </article>
          ))}
        </div>
      </section>

      <section className="esi-product-band" aria-labelledby="product-equipped-heading">
        <header className="esi-product-band__head">
          <h2 id="product-equipped-heading">{product.equippedHeading}</h2>
          <p>{product.equippedSub}</p>
        </header>
        <div className="esi-product-grid esi-product-grid--3">
          {product.equipped.map((f) => (
            <article key={f.id} className="esi-product-card">
              <h3>{f.title}</h3>
              <p>{f.body}</p>
              <Link href={f.linkHref} className="esi-product-card__link">
                {f.linkLabel} →
              </Link>
              <ProductMockup id={f.mockup} />
            </article>
          ))}
        </div>
      </section>

      <section className="esi-product-band" aria-labelledby="product-extend-heading">
        <header className="esi-product-band__head">
          <h2 id="product-extend-heading">{product.extendHeading}</h2>
          <p>{product.extendSub}</p>
        </header>
        <div className="esi-product-grid esi-product-grid--3">
          {product.extend.map((f) => (
            <article key={f.id} className="esi-product-card">
              <h3>{f.title}</h3>
              <p>{f.body}</p>
              <Link href={f.linkHref} className="esi-product-card__link">
                {f.linkLabel} →
              </Link>
              <ProductMockup id={f.mockup} />
            </article>
          ))}
        </div>
      </section>

      <section className="esi-product-band esi-product-band--works" aria-labelledby="product-works-heading">
        <header className="esi-product-band__head">
          <h2 id="product-works-heading">{product.worksWithHeading}</h2>
          <p>{product.worksWithSub}</p>
        </header>
        <div className="esi-product-grid esi-product-grid--3">
          {product.worksWith.map((w) => (
            <article key={w.id} className="esi-product-card esi-product-card--works">
              <h3>{w.title}</h3>
              <p>{w.body}</p>
              {w.linkHref && w.linkLabel ? (
                <Link href={w.linkHref} className="esi-product-card__link">
                  {w.linkLabel} →
                </Link>
              ) : null}
            </article>
          ))}
        </div>
      </section>

      <p className="esi-product-page__trusted">{product.trustedLine}</p>

      <section className="esi-product-highlights" aria-labelledby="product-highlights-heading">
        <h2 id="product-highlights-heading">Recent highlights</h2>
        <ul className="esi-product-highlights__list">
          {product.highlights.map((h) => (
            <li key={h.title} className="esi-product-highlights__item">
              <h3>{h.title}</h3>
              <p>{h.body}</p>
              <p className="esi-product-highlights__meta">
                {h.category} · {h.date}
              </p>
            </li>
          ))}
        </ul>
        <Link href="/changelog" className="esi-product-card__link">
          View more posts →
        </Link>
      </section>
    </main>
  );
}
