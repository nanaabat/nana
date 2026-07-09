"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { ProductChapter, ProductPageData } from "@/lib/product/product-pages";
import { productNavLinks } from "@/lib/nav/site-nav";

type Props = {
  product: ProductPageData;
};

function SceneVisual({ visual }: { visual: ProductChapter["visual"] | ProductPageData["hero"]["visual"] }) {
  return (
    <div className={`esi-apple-scene__visual esi-apple-scene__visual--${visual}`} aria-hidden>
      <div className="esi-apple-scene__frame">
        {visual === "timeline" || visual === "anywhere" ? (
          <div className="esi-apple-scene__lines">
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
        ) : null}
        {visual === "branch" ? (
          <div className="esi-apple-scene__branch">
            <i className="esi-apple-scene__trunk" />
            <i className="esi-apple-scene__arm esi-apple-scene__arm--a" />
            <i className="esi-apple-scene__arm esi-apple-scene__arm--b" />
            <span className="esi-apple-scene__tag">main</span>
            <span className="esi-apple-scene__tag esi-apple-scene__tag--alt">explore</span>
          </div>
        ) : null}
        {visual === "dial" || visual === "restore" ? (
          <div className="esi-apple-scene__dial">
            <i className="esi-apple-scene__dial-hub" />
            <i className="esi-apple-scene__dial-arm" />
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <i key={i} className="esi-apple-scene__dial-tick" style={{ ["--i" as string]: i }} />
            ))}
          </div>
        ) : null}
        {visual === "compare" ? (
          <div className="esi-apple-scene__compare">
            <div className="esi-apple-scene__lines">
              <span />
              <span />
              <span />
            </div>
            <div className="esi-apple-scene__lines">
              <span />
              <span />
              <span />
            </div>
          </div>
        ) : null}
        {visual === "cad" ? (
          <div className="esi-apple-scene__cad">
            <span className="esi-apple-scene__cad-app">.3dm</span>
            <i className="esi-apple-scene__cad-arrow" />
            <span className="esi-apple-scene__cad-app">.dwg</span>
            <i className="esi-apple-scene__cad-arrow" />
            <span className="esi-apple-scene__cad-app">.ai</span>
          </div>
        ) : null}
        {visual === "collab" ? (
          <div className="esi-apple-scene__collab">
            <div className="esi-apple-scene__collab-people" aria-hidden>
              <span className="esi-apple-scene__collab-avatar">A</span>
              <span className="esi-apple-scene__collab-avatar esi-apple-scene__collab-avatar--b">Y</span>
            </div>
            <div className="esi-apple-scene__lines esi-apple-scene__lines--collab">
              <span />
              <span />
              <span />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function ProductPageView({ product }: Props) {
  const { hero, chapters, pillars, closing } = product;
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const nodes = root.querySelectorAll(".esi-apple-reveal");
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.18, rootMargin: "0px 0px -8% 0px" },
    );
    nodes.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [product.slug]);

  return (
    <div ref={rootRef} className="esi-product-story" key={product.slug}>
      <nav className="esi-product-strip" aria-label="Products">
        {productNavLinks.map((link) => {
          const slug = link.href.replace("/product/", "");
          const active = slug === product.slug;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`esi-product-strip__tab${active ? " is-active" : ""}`}
              aria-current={active ? "page" : undefined}
            >
              <span className="esi-product-strip__name">{link.label}</span>
              <span className="esi-product-strip__blurb">{link.blurb}</span>
            </Link>
          );
        })}
      </nav>

      <section className="esi-apple-hero esi-apple-reveal is-in" aria-labelledby="product-hero-heading">
        <p className="esi-apple-hero__brand">{product.name}</p>
        <p className="esi-apple-hero__axis">{hero.axis}</p>
        <h1 id="product-hero-heading" className="esi-apple-hero__hook">
          {hero.hook}
        </h1>
        <p className="esi-apple-hero__lede">{hero.lede}</p>
        <div className="esi-apple-hero__ctas">
          <Link href={closing.primaryCta.href} className="esi-apple-hero__cta">
            {closing.primaryCta.label}
          </Link>
          <a href="#story" className="esi-apple-hero__cta-ghost">
            Learn more
          </a>
        </div>
        <div className="esi-apple-hero__stage">
          <SceneVisual visual={hero.visual} />
          <p className="esi-apple-hero__caption">{hero.visualCaption}</p>
        </div>
      </section>

      <div id="story" className="esi-apple-story">
        {chapters.map((chapter, index) => (
          <section
            key={chapter.id}
            className={`esi-apple-scene esi-apple-reveal${index % 2 === 1 ? " esi-apple-scene--flip" : ""}`}
            aria-labelledby={`scene-${chapter.id}`}
            style={{ ["--reveal-delay" as string]: `${index * 40}ms` }}
          >
            <div className="esi-apple-scene__copy">
              <h2 id={`scene-${chapter.id}`} className="esi-apple-scene__lead">
                <span className="esi-apple-scene__strong">{chapter.strong}</span>{" "}
                <span className="esi-apple-scene__soft">{chapter.soft}</span>
              </h2>
              <p className="esi-apple-scene__body">{chapter.body}</p>
            </div>
            <SceneVisual visual={chapter.visual} />
          </section>
        ))}
      </div>

      <section className="esi-apple-pillars esi-apple-reveal" aria-labelledby="product-pillars-heading">
        <h2 id="product-pillars-heading" className="esi-apple-pillars__title">
          {product.pillarsTitle}
        </h2>
        <ul className="esi-apple-pillars__list">
          {pillars.map((pillar) => (
            <li key={pillar.id} className="esi-apple-pillars__item">
              <div className="esi-apple-pillars__copy">
                <h3>{pillar.title}</h3>
                <p>{pillar.body}</p>
              </div>
              <Link href={pillar.linkHref} className="esi-apple-pillars__link">
                {pillar.linkLabel}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="esi-apple-close esi-apple-reveal" aria-labelledby="product-close-heading">
        <h2 id="product-close-heading" className="esi-apple-close__title">
          {closing.title}
        </h2>
        <p className="esi-apple-close__body">{closing.body}</p>
        <div className="esi-apple-close__ctas">
          <Link href={closing.primaryCta.href} className="esi-apple-hero__cta">
            {closing.primaryCta.label}
          </Link>
          <Link href={closing.secondaryCta.href} className="esi-apple-hero__cta-ghost">
            {closing.secondaryCta.label}
          </Link>
        </div>
      </section>

      <nav className="esi-product-next" aria-label="More products">
        <p className="esi-product-next__label">Continue exploring</p>
        <div className="esi-product-next__row">
          {productNavLinks
            .filter((l) => l.href !== `/product/${product.slug}`)
            .map((link) => (
              <Link key={link.href} href={link.href} className="esi-product-next__card">
                <span className="esi-product-next__name">{link.label}</span>
                <span className="esi-product-next__blurb">{link.blurb}</span>
              </Link>
            ))}
        </div>
      </nav>
    </div>
  );
}
