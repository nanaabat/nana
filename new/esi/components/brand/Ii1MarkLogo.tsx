type Ii1MarkLogoProps = {
  /** Visual height in px; width scales with the mark aspect (~112×62). */
  height?: number;
  className?: string;
  /**
   * `auto` follows `data-esi-theme`.
   * `on-dark` = white ink (dark panels). `on-light` = black ink (light panels).
   */
  surface?: "auto" | "on-light" | "on-dark";
};

/**
 * II.I wordmark — transparent PNGs, no tile background.
 * Works on light and dark screens via dual assets (same pattern as EsiLogoMark).
 */
export function Ii1MarkLogo({
  height = 28,
  className = "",
  surface = "auto",
}: Ii1MarkLogoProps) {
  const width = Math.round((height * 112) / 62);
  const cls = `ii1-mark-logo ii1-mark-logo--${surface} ${className}`.trim();

  return (
    <span className={cls} style={{ height, width }} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element -- brand mark pair; avoid layout shift */}
      <img
        src="/brand/ii1-mark-light.png"
        width={width}
        height={height}
        alt=""
        draggable={false}
        className="ii1-mark-logo__img ii1-mark-logo__img--light"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/ii1-mark-dark.png"
        width={width}
        height={height}
        alt=""
        draggable={false}
        className="ii1-mark-logo__img ii1-mark-logo__img--dark"
      />
    </span>
  );
}
