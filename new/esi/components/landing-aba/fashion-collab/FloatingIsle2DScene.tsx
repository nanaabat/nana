"use client";

type Variant = "v40" | "v80";

type Props = {
  variant: Variant;
};

/**
 * Sky Harbor — same 2D platformer layout.
 * v40: chunky pixel prototype with step animations.
 * v80: polished rebuild with parallax, particles, and smooth motion.
 */
export function FloatingIsle2DScene({ variant }: Props) {
  const px = variant === "v40";

  return (
    <div className={`esi-gw-scene esi-gw-scene--${variant}`} aria-hidden>
      <div className="esi-gw-scene__sky" />

      {!px ? <div className="esi-gw-scene__sun-rays" /> : null}
      <div className="esi-gw-scene__sun" />

      <div className="esi-gw-scene__clouds">
        <div className="esi-gw-scene__cloud esi-gw-scene__cloud--a" />
        <div className="esi-gw-scene__cloud esi-gw-scene__cloud--b" />
        <div className="esi-gw-scene__cloud esi-gw-scene__cloud--c" />
      </div>

      {!px ? (
        <div className="esi-gw-scene__birds" aria-hidden>
          <span />
          <span />
        </div>
      ) : null}

      <div className="esi-gw-scene__stage">
        <div className="esi-gw-scene__isle esi-gw-scene__isle--mini">
          <div className="esi-gw-scene__isle-grass" />
          <div className="esi-gw-scene__isle-dirt" />
        </div>

        <div className="esi-gw-scene__isle esi-gw-scene__isle--main">
          <div className="esi-gw-scene__isle-grass">
            {!px ? <span className="esi-gw-scene__grass-shimmer" /> : null}
          </div>
          <div className="esi-gw-scene__isle-dirt" />

          <div className="esi-gw-scene__tree">
            <div className="esi-gw-scene__tree-trunk" />
            <div className="esi-gw-scene__tree-top">
              <span className="esi-gw-scene__tree-leaf esi-gw-scene__tree-leaf--a" />
              <span className="esi-gw-scene__tree-leaf esi-gw-scene__tree-leaf--b" />
              <span className="esi-gw-scene__tree-leaf esi-gw-scene__tree-leaf--c" />
            </div>
          </div>

          <div className="esi-gw-scene__hero">
            {!px ? <div className="esi-gw-scene__hero-shadow" /> : null}
            {px ? (
              <>
                <div className="esi-gw-scene__hero-hat" />
                <div className="esi-gw-scene__hero-body px" />
                <div className="esi-gw-scene__hero-legs">
                  <span />
                  <span />
                </div>
              </>
            ) : (
              <>
                <div className="esi-gw-scene__hero-cape" />
                <div className="esi-gw-scene__hero-body hd">
                  <span className="esi-gw-scene__hero-face" />
                </div>
              </>
            )}
          </div>

          <div className="esi-gw-scene__coin">
            {!px ? <span className="esi-gw-scene__coin-spark" /> : null}
            <span className="esi-gw-scene__coin-face" />
          </div>

          <div className="esi-gw-scene__flag">
            <div className="esi-gw-scene__flag-pole" />
            <div className="esi-gw-scene__flag-cloth" />
          </div>
        </div>
      </div>

      {!px ? (
        <div className="esi-gw-scene__particles" aria-hidden>
          <span /><span /><span /><span /><span /><span />
        </div>
      ) : null}

      {!px ? <div className="esi-gw-scene__vignette" /> : null}
    </div>
  );
}

