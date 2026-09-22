"use client";

import { useEffect, useRef, useState } from "react";

type ComparePastPresentDiffProps = {
  pastUrl: string;
  presentUrl: string;
  className?: string;
  /** Extra class on the canvas (or fill shell when `fill`). */
  canvasClassName?: string;
  /** Max width of the canvas (height follows preview box) */
  maxWidth?: number;
  /** Stretch into parent (Looking Diff color map). */
  fill?: boolean;
};

type Rgb = { r: number; g: number; b: number };

/** Soft-industrial Changes palette (matches ChronicleChangesOrbit). */
const PALETTE = {
  /** Present base stays photographic; unused for fill when overlaying. */
  add: { r: 255, g: 106, b: 61 },
  del: { r: 120, g: 128, b: 138 },
  chg: { r: 196, g: 165, b: 116 },
} as const;

/**
 * Stills fallback for Changes: keep B's clean shaded still, tint only the
 * pixels that moved (signature orange add, cool slate remove, warm moved).
 * Prefer ChronicleChangesOrbit when display meshes exist.
 */
export function ComparePastPresentDiff({
  pastUrl,
  presentUrl,
  className = "",
  canvasClassName = "h-44",
  maxWidth = 560,
  fill = false,
}: ComparePastPresentDiffProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [errorHint, setErrorHint] = useState<string | null>(null);
  const [drawWidth, setDrawWidth] = useState(maxWidth);

  useEffect(() => {
    if (!fill || !shellRef.current) {
      setDrawWidth(maxWidth);
      return;
    }
    const el = shellRef.current;
    const sync = () => {
      const w = Math.max(160, Math.floor(el.clientWidth || maxWidth));
      setDrawWidth(Math.min(maxWidth, w));
    };
    sync();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(sync) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [fill, maxWidth]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !pastUrl || !presentUrl) return;

    let cancelled = false;
    setStatus("loading");
    setErrorHint(null);

    const load = (src: string): Promise<HTMLImageElement> =>
      new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("image load failed"));
        img.src = src;
      });

    void (async () => {
      try {
        const [past, present] = await Promise.all([load(pastUrl), load(presentUrl)]);
        if (cancelled) return;

        const cw = Math.max(past.width, present.width);
        const ch = Math.max(past.height, present.height);
        const scale = Math.min(1, drawWidth / cw);
        const w = Math.max(1, Math.round(cw * scale));
        const h = Math.max(1, Math.round(ch * scale));

        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          setStatus("error");
          setErrorHint("Canvas unsupported");
          return;
        }

        const c0 = document.createElement("canvas");
        c0.width = cw;
        c0.height = ch;
        const x0 = c0.getContext("2d");
        const c1 = document.createElement("canvas");
        c1.width = cw;
        c1.height = ch;
        const x1 = c1.getContext("2d");
        if (!x0 || !x1) {
          setStatus("error");
          setErrorHint("Canvas unsupported");
          return;
        }

        x0.drawImage(past, 0, 0, cw, ch);
        x1.drawImage(present, 0, 0, cw, ch);

        const d0 = x0.getImageData(0, 0, cw, ch);
        const d1 = x1.getImageData(0, 0, cw, ch);
        const out = ctx.createImageData(w, h);

        const DIST = 32;
        const LUM = 16;
        const p0 = d0.data;
        const p1 = d1.data;
        const po = out.data;

        const tint = (base: Rgb, accent: Rgb, amount: number): Rgb => {
          const t = Math.min(1, Math.max(0, amount));
          return {
            r: Math.round(base.r * (1 - t) + accent.r * t),
            g: Math.round(base.g * (1 - t) + accent.g * t),
            b: Math.round(base.b * (1 - t) + accent.b * t),
          };
        };

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const sx = Math.floor((x / w) * cw);
            const sy = Math.floor((y / h) * ch);
            const i = (sy * cw + sx) * 4;
            const j = (y * w + x) * 4;

            const r0 = p0[i],
              g0 = p0[i + 1],
              b0 = p0[i + 2],
              a0 = p0[i + 3];
            const r1 = p1[i],
              g1 = p1[i + 1],
              b1 = p1[i + 2],
              a1 = p1[i + 3];

            const base: Rgb = { r: r1, g: g1, b: b1 };
            const dr = r1 - r0,
              dg = g1 - g0,
              db = b1 - b0,
              da = a1 - a0;
            const dist = Math.sqrt(dr * dr + dg * dg + db * db + da * da);

            const l0 = r0 + g0 + b0 + a0 * 0.25;
            const l1 = r1 + g1 + b1 + a1 * 0.25;
            const deltaL = l1 - l0;

            let paint = base;
            if (dist >= DIST) {
              const strength = Math.min(1, 0.35 + dist / 160);
              if (deltaL > LUM) {
                paint = tint(base, PALETTE.add, strength * 0.72);
              } else if (deltaL < -LUM) {
                paint = tint(base, PALETTE.del, strength * 0.65);
              } else {
                paint = tint(base, PALETTE.chg, strength * 0.55);
              }
            }

            po[j] = paint.r;
            po[j + 1] = paint.g;
            po[j + 2] = paint.b;
            po[j + 3] = a1 > 0 ? 255 : 255;
          }
        }

        ctx.putImageData(out, 0, 0);
        setStatus("ready");
      } catch {
        if (!cancelled) {
          setStatus("error");
          setErrorHint("Could not compute diff (CORS or load). Side-by-side still works.");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pastUrl, presentUrl, drawWidth]);

  if (status === "error") {
    return (
      <div
        ref={shellRef}
        className={`esi-tm-color-diff esi-tm-color-diff--error ${fill ? "esi-tm-color-diff--fill" : ""} ${canvasClassName} ${className}`}
      >
        {errorHint || "Diff unavailable"}
      </div>
    );
  }

  return (
    <div
      ref={shellRef}
      className={`esi-tm-color-diff ${fill ? "esi-tm-color-diff--fill" : ""} ${className}`}
    >
      {status === "loading" ? (
        <div className="esi-tm-color-diff__loading" role="status">
          Building color map…
        </div>
      ) : null}
      <canvas
        ref={canvasRef}
        className={`esi-tm-color-diff__canvas ${canvasClassName}`}
        aria-label="A vs B changes: orange added, slate removed, on B still"
      />
    </div>
  );
}
