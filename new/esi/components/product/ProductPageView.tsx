import Link from "next/link";
import type { ProductChapter, ProductPageData } from "@/lib/product/product-pages";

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
      </div>
    </div>
  );
}

export function ProductPageView({ product }: Props) {
  const { hero, chapters, pillars, closing } = product;

  return (
    <>
      {/* Hero — brand first, one hook, one lede, one visual */}
      <section className="esi-apple-hero" aria-labelledby="product-hero-heading">
        <p className="esi-apple-hero__brand">{product.name}</p>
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

      {/* Story scenes — one idea each, Apple lead typography */}
      <div id="story" className="esi-apple-story">
        {chapters.map((chapter, index) => (
          <section
            key={chapter.id}
            className={`esi-apple-scene${index % 2 === 1 ? " esi-apple-scene--flip" : ""}`}
            aria-labelledby={`scene-${chapter.id}`}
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

      {/* Pillars — sparse list, not cards */}
      <section className="esi-apple-pillars" aria-labelledby="product-pillars-heading">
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

      {/* Close */}
      <section className="esi-apple-close" aria-labelledby="product-close-heading">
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
    </>
  );
}
