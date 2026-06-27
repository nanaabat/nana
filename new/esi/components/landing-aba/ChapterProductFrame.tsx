"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

type Props = {
  active: boolean;
  beat: number;
  chapterIndex: number;
  flopDirection?: number;
  screenTone?: "light" | "dark";
  flipping?: boolean;
  children: ReactNode;
};

/** MacBook shell — one laptop across all chapters; flops on chapter change. */
export function ChapterProductFrame({
  active,
  beat,
  chapterIndex,
  flopDirection = 1,
  screenTone = "light",
  flipping = false,
  children,
}: Props) {
  const reveal = active ? Math.min(1, 0.12 + beat * 1.08) : 0;
  const lidOpen = active ? Math.min(1, 0.05 + beat * 0.95) : 0;
  const prevChapter = useRef(chapterIndex);
  const [flopping, setFlopping] = useState(false);
  const [dir, setDir] = useState(flopDirection);

  useEffect(() => {
    if (prevChapter.current === chapterIndex) return;
    setDir(chapterIndex > prevChapter.current ? 1 : -1);
    setFlopping(true);
    prevChapter.current = chapterIndex;
    const t = window.setTimeout(() => setFlopping(false), 760);
    return () => window.clearTimeout(t);
  }, [chapterIndex]);

  const isFlipping = flopping || flipping;

  return (
    <div
      className={[
        "esi-chapters__macbook",
        `esi-chapters__macbook--${screenTone}`,
        active ? "is-active" : "",
        isFlipping ? "is-flopping" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      data-chapter={chapterIndex}
      data-flop-dir={dir}
      style={
        {
          "--device-reveal": reveal,
          "--lid-open": lidOpen,
          "--flop-dir": dir,
        } as CSSProperties
      }
      aria-hidden
    >
      <div className="esi-chapters__macbook-aura" aria-hidden />
      <div className="esi-chapters__macbook-floor-shadow" />

      <div className={`esi-chapters__macbook-body${isFlipping ? " is-flopping" : ""}`}>
        <div className="esi-chapters__macbook-lid-wrap">
          <div className="esi-chapters__macbook-lid">
            <div className="esi-chapters__macbook-lid-rim" />
            <div className="esi-chapters__macbook-lid-inner">
              <div className="esi-chapters__macbook-bezel">
                <div className="esi-chapters__macbook-notch">
                  <span className="esi-chapters__macbook-camera" />
                </div>
                <div className="esi-chapters__macbook-display">
                  <div className="esi-chapters__macbook-screen-flip">{children}</div>
                </div>
              </div>
              <div className="esi-chapters__macbook-glare" />
            </div>
          </div>
        </div>

        <div className="esi-chapters__macbook-hinge" aria-hidden>
          <span />
        </div>

        <div className="esi-chapters__macbook-base">
          <div className="esi-chapters__macbook-base-shelf" />
          <div className="esi-chapters__macbook-deck">
            <div className="esi-chapters__macbook-deck-top">
              <div className="esi-chapters__macbook-speaker" />
              <div className="esi-chapters__macbook-speaker" />
            </div>
            <svg className="esi-chapters__macbook-keys" viewBox="0 0 520 52" aria-hidden>
              {[
                { count: 14, y: 2, w: 28, offset: 10 },
                { count: 14, y: 16, w: 28, offset: 10 },
                { count: 12, y: 30, w: 32, offset: 18 },
              ].flatMap((row, ri) =>
                Array.from({ length: row.count }, (_, i) => (
                  <rect
                    key={`${ri}-${i}`}
                    x={row.offset + i * (row.w + 4)}
                    y={row.y}
                    width={row.w}
                    height={12}
                    rx={2.5}
                    className="esi-chapters__macbook-key"
                  />
                )),
              )}
            </svg>
            <div className="esi-chapters__macbook-trackpad" />
          </div>
          <div className="esi-chapters__macbook-foot" />
        </div>
      </div>
    </div>
  );
}
