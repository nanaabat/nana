"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ProductChapter, ProductPageData, ProductSlug } from "@/lib/product/product-pages";
import { productNavLinks } from "@/lib/nav/site-nav";
import { hasProductMedia } from "@/lib/product/product-media";
import { ProductCadMedia } from "@/components/product/ProductCadMedia";

type Props = {
  product: ProductPageData;
};

function SceneVisual({
  visual,
  productSlug,
  sceneId,
  priority = false,
}: {
  visual: ProductChapter["visual"] | ProductPageData["hero"]["visual"];
  productSlug: ProductSlug;
  sceneId: string;
  priority?: boolean;
}) {
  const useMedia = hasProductMedia(productSlug, sceneId);

  return (
    <div
      className={`esi-ps__visual esi-ps__visual--${visual}${useMedia ? " esi-ps__visual--media" : ""}`}
      aria-hidden
    >
      <div className={`esi-ps__frame${useMedia ? " esi-ps__frame--media" : ""}`}>
        {useMedia ? (
          <ProductCadMedia slug={productSlug} sceneId={sceneId} priority={priority} />
        ) : (
          <>
            <div className="esi-ps__frame-glow" />
            <div className="esi-ps__frame-sweep" />
            <p className="esi-ps__media-fallback">{visual}</p>
          </>
        )}
      </div>
    </div>
  );
}

export function ProductPageView({ product }: Props) {
  const { hero, chapters, pillars, closing } = product;
  const rootRef = useRef<HTMLDivElement>(null);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    setEntered(false);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setEntered(true);
      return;
    }
    let enterId = 0;
    const exitId = requestAnimationFrame(() => {
      enterId = requestAnimationFrame(() => setEntered(true));
    });
    return () => {
      cancelAnimationFrame(exitId);
      cancelAnimationFrame(enterId);
    };
  }, [product.slug]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const nodes = root.querySelectorAll(".esi-ps__reveal");
    if (reduce) {
      nodes.forEach((n) => n.classList.add("is-in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.18, rootMargin: "0px 0px -12% 0px" },
    );
    nodes.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [product.slug]);

  return (
    <div
      ref={rootRef}
      className={`esi-ps${entered ? " is-entered" : ""}`}
      data-product={product.slug as ProductSlug}
      data-motion="cinema"
      key={product.slug}
    >
      <div className="esi-ps__atmosphere" aria-hidden />
      <div className="esi-ps__grain" aria-hidden />

      <nav className="esi-ps__strip" aria-label="Products">
        {productNavLinks.map((link) => {
          const slug = link.href.replace("/product/", "");
          const active = slug === product.slug;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`esi-ps__strip-tab${active ? " is-active" : ""}`}
              aria-current={active ? "page" : undefined}
              data-product={slug}
            >
              <span className="esi-ps__strip-name">{link.label}</span>
              <span className="esi-ps__strip-blurb">{link.blurb}</span>
            </Link>
          );
        })}
      </nav>

      <section className="esi-ps__hero esi-ps__reveal is-in" aria-labelledby="product-hero-heading">
        <p className="esi-ps__brand">{product.name}</p>
        <p className="esi-ps__axis">{hero.axis}</p>
        <h1 id="product-hero-heading" className="esi-ps__hook">
          {hero.hook}
        </h1>
        <p className="esi-ps__lede">{hero.lede}</p>
        <div className="esi-ps__ctas">
          <Link href={closing.primaryCta.href} className="esi-ps__cta">
            {closing.primaryCta.label}
          </Link>
          <a href="#story" className="esi-ps__cta-ghost">
            Learn more
          </a>
        </div>
        <div className="esi-ps__stage">
          <div className="esi-ps__stage-beam" aria-hidden />
          <SceneVisual
            visual={hero.visual}
            productSlug={product.slug}
            sceneId="hero"
            priority
          />
          <p className="esi-ps__caption">{hero.visualCaption}</p>
        </div>
      </section>

      <div id="story" className="esi-ps__story">
        {chapters.map((chapter, index) => (
          <section
            key={chapter.id}
            className={`esi-ps__scene esi-ps__reveal${index % 2 === 1 ? " esi-ps__scene--flip" : ""}`}
            aria-labelledby={`scene-${chapter.id}`}
            style={{ ["--reveal-delay" as string]: `${80 + index * 60}ms` }}
          >
            <div className="esi-ps__copy">
              <h2 id={`scene-${chapter.id}`} className="esi-ps__lead">
                <span className="esi-ps__strong">{chapter.strong}</span>{" "}
                <span className="esi-ps__soft">{chapter.soft}</span>
              </h2>
              <p className="esi-ps__body">{chapter.body}</p>
            </div>
            <SceneVisual
              visual={chapter.visual}
              productSlug={product.slug}
              sceneId={chapter.id}
            />
          </section>
        ))}
      </div>

      <section className="esi-ps__pillars esi-ps__reveal" aria-labelledby="product-pillars-heading">
        <h2 id="product-pillars-heading" className="esi-ps__pillars-title">
          {product.pillarsTitle}
        </h2>
        <ul className="esi-ps__pillars-list">
          {pillars.map((pillar, i) => (
            <li
              key={pillar.id}
              className="esi-ps__pillar"
              style={{ ["--pillar-delay" as string]: `${i * 70}ms` }}
            >
              <div className="esi-ps__pillar-copy">
                <h3>{pillar.title}</h3>
                <p>{pillar.body}</p>
              </div>
              <Link href={pillar.linkHref} className="esi-ps__pillar-link">
                {pillar.linkLabel}
                <span aria-hidden> →</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="esi-ps__close esi-ps__reveal" aria-labelledby="product-close-heading">
        <h2 id="product-close-heading" className="esi-ps__close-title">
          {closing.title}
        </h2>
        <p className="esi-ps__close-body">{closing.body}</p>
        <div className="esi-ps__ctas">
          <Link href={closing.primaryCta.href} className="esi-ps__cta">
            {closing.primaryCta.label}
          </Link>
          <Link href={closing.secondaryCta.href} className="esi-ps__cta-ghost">
            {closing.secondaryCta.label}
          </Link>
        </div>
      </section>

      <nav className="esi-ps__next esi-ps__reveal" aria-label="More products">
        <p className="esi-ps__next-label">Continue exploring</p>
        <div className="esi-ps__next-row">
          {productNavLinks
            .filter((l) => l.href !== `/product/${product.slug}`)
            .map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="esi-ps__next-card"
                data-product={link.href.replace("/product/", "")}
              >
                <span className="esi-ps__next-name">{link.label}</span>
                <span className="esi-ps__next-blurb">{link.blurb}</span>
              </Link>
            ))}
        </div>
      </nav>
    </div>
  );
}
