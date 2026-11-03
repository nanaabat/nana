"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DoudSurfaceLink } from "@/components/doud/DoudSurfaceLink";
import type { ProductChapter, ProductPageData, ProductSlug } from "@/lib/product/product-pages";
import { DOUD_MODEL_DISPLAY } from "@/lib/doud/model-display";
import { DOOD_NAME } from "@/lib/ooo/dood";
import { productNavLinks } from "@/lib/nav/site-nav";

type Props = {
  product: ProductPageData;
};

/** Monochrome product marks — stroke uses currentColor so light/dark both read. */
function ProductStripIcon({ slug }: { slug: string }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 18 18",
    fill: "none",
    "aria-hidden": true as const,
    className: "esi-ps__strip-icon",
  };

  if (slug === "echo") {
    return (
      <svg {...common}>
        <circle cx="3.5" cy="9" r="1.35" fill="currentColor" opacity="0.45" />
        <circle cx="7.25" cy="9" r="1.35" fill="currentColor" opacity="0.65" />
        <circle cx="11" cy="9" r="1.35" fill="currentColor" opacity="0.85" />
        <circle cx="14.75" cy="9" r="1.55" fill="currentColor" />
        <path d="M3.5 9h11.25" stroke="currentColor" strokeWidth="1.2" opacity="0.35" />
      </svg>
    );
  }

  if (slug === "orwrd") {
    return (
      <svg {...common}>
        <path
          d="M5 15.5V4.5M5 8.5h5.5a2.5 2.5 0 0 0 2.5-2.5V4.5M5 11.5h4.5a2.5 2.5 0 0 1 2.5 2.5v1.5"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (slug === "inum") {
    return (
      <svg {...common}>
        <rect x="2.5" y="4.5" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.25" opacity="0.55" />
        <rect x="7.5" y="5.5" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.25" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <circle cx="6.5" cy="9" r="3.1" stroke="currentColor" strokeWidth="1.25" />
      <circle cx="11.5" cy="9" r="3.1" stroke="currentColor" strokeWidth="1.25" opacity="0.7" />
    </svg>
  );
}

function SceneVisual({ visual }: { visual: ProductChapter["visual"] | ProductPageData["hero"]["visual"] }) {
  return (
    <div className={`esi-ps__visual esi-ps__visual--${visual}`} aria-hidden>
      <div className="esi-ps__frame">
        <div className="esi-ps__frame-glow" />
        {visual === "timeline" ? (
          <div className="esi-ps__lines esi-ps__lines--story">
            <span data-moment="1" />
            <span data-moment="2" />
            <span data-moment="3" />
            <span data-moment="4" />
            <span data-moment="5" className="esi-ps__lines-now" />
          </div>
        ) : null}
        {visual === "anywhere" ? (
          <div className="esi-ps__rail">
            <i className="esi-ps__rail-track" />
            <i className="esi-ps__rail-fill" />
            <span className="esi-ps__rail-node" />
            <span className="esi-ps__rail-node esi-ps__rail-node--mid" />
            <span className="esi-ps__rail-node esi-ps__rail-node--now" />
            <span className="esi-ps__rail-label">then</span>
            <span className="esi-ps__rail-label esi-ps__rail-label--now">now</span>
          </div>
        ) : null}
        {visual === "branch" ? (
          <div className="esi-ps__branch">
            <i className="esi-ps__trunk" />
            <i className="esi-ps__arm esi-ps__arm--a" />
            <i className="esi-ps__arm esi-ps__arm--b" />
            <span className="esi-ps__tag">main</span>
            <span className="esi-ps__tag esi-ps__tag--alt">explore</span>
          </div>
        ) : null}
        {visual === "dial" || visual === "restore" ? (
          <div className="esi-ps__dial">
            <i className="esi-ps__dial-ring" />
            <i className="esi-ps__dial-hub" />
            <i className="esi-ps__dial-arm" />
            <span className="esi-ps__dial-land">Tue</span>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <i key={i} className="esi-ps__dial-tick" style={{ ["--i" as string]: i }} />
            ))}
          </div>
        ) : null}
        {visual === "compare" ? (
          <div className="esi-ps__compare">
            <div className="esi-ps__lines">
              <span />
              <span />
              <span />
            </div>
            <div className="esi-ps__lines">
              <span />
              <span />
              <span />
            </div>
          </div>
        ) : null}
        {visual === "cad" ? (
          <div className="esi-ps__cad">
            <span className="esi-ps__cad-app">.3dm</span>
            <i className="esi-ps__cad-arrow" />
            <span className="esi-ps__cad-app">.dwg</span>
            <i className="esi-ps__cad-arrow" />
            <span className="esi-ps__cad-app">.ai</span>
          </div>
        ) : null}
        {visual === "collab" ? (
          <div className="esi-ps__collab">
            <div className="esi-ps__collab-people">
              <span className="esi-ps__collab-avatar">A</span>
              <span className="esi-ps__collab-avatar esi-ps__collab-avatar--b">Y</span>
            </div>
            <div className="esi-ps__mist-pulse" />
            <div className="esi-ps__mist-moment">
              <i />
              <span />
            </div>
            <p className="esi-ps__mist-caption">
              {DOUD_MODEL_DISPLAY.mist} · live on {DOUD_MODEL_DISPLAY.echo}
            </p>
          </div>
        ) : null}
        {visual === "ooo" ? (
          <div className="esi-ps__ooo">
            <span className="esi-ps__ooo-mark">OOO</span>
            <p className="esi-ps__ooo-sub">memory under {DOOD_NAME}</p>
            <ul className="esi-ps__ooo-terms">
              <li>Vault</li>
              <li>Chronicle</li>
              <li>Jump</li>
              <li>Commit</li>
            </ul>
          </div>
        ) : null}
        {visual === "model" ? (
          <div className="esi-ps__model">
            <span className="esi-ps__model-chip">{DOUD_MODEL_DISPLAY.echo}</span>
            <i className="esi-ps__model-plus" />
            <span className="esi-ps__model-chip esi-ps__model-chip--orwrd">{DOUD_MODEL_DISPLAY.orwrd}</span>
            <span className="esi-ps__model-result">→ {DOUD_MODEL_DISPLAY.orwrd}</span>
          </div>
        ) : null}
        {visual === "suggest" ? (
          <div className="esi-ps__suggest">
            <div className="esi-ps__suggest-row">
              <i className="esi-ps__suggest-dot" />
              <span className="esi-ps__suggest-bar esi-ps__suggest-bar--a" />
            </div>
            <div className="esi-ps__suggest-row">
              <i className="esi-ps__suggest-dot" />
              <span className="esi-ps__suggest-bar esi-ps__suggest-bar--b" />
            </div>
            <div className="esi-ps__suggest-row esi-ps__suggest-row--active">
              <i className="esi-ps__suggest-dot" />
              <span className="esi-ps__suggest-bar esi-ps__suggest-bar--c" />
              <span className="esi-ps__suggest-hint">OOO</span>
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
    const nodes = root.querySelectorAll(".esi-ps__reveal");
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.14, rootMargin: "0px 0px -10% 0px" },
    );
    nodes.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [product.slug]);

  return (
    <div
      ref={rootRef}
      className={`esi-ps${entered ? " is-entered" : ""}`}
      data-product={product.slug as ProductSlug}
      key={product.slug}
    >
      <div className="esi-ps__atmosphere" aria-hidden />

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
              <ProductStripIcon slug={slug} />
              <span className="esi-ps__strip-copy">
                <span className="esi-ps__strip-name">{link.label}</span>
                <span className="esi-ps__strip-blurb">{link.blurb}</span>
              </span>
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
          <SceneVisual visual={hero.visual} />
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
            <SceneVisual visual={chapter.visual} />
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
          <DoudSurfaceLink href={closing.secondaryCta.href} className="esi-ps__cta-ghost">
            {closing.secondaryCta.label}
          </DoudSurfaceLink>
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
                <ProductStripIcon slug={link.href.replace("/product/", "")} />
                <span className="esi-ps__next-name">{link.label}</span>
                <span className="esi-ps__next-blurb">{link.blurb}</span>
              </Link>
            ))}
        </div>
      </nav>
    </div>
  );
}
