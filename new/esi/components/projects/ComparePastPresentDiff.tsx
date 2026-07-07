"use client";

import { useEffect, useRef, useState } from "react";

type ComparePastPresentDiffProps = {
  pastUrl: string;
  presentUrl: string;
  className?: string;
  /** Tailwind height class for the preview canvas (e.g. h-52 for turntable). */
  canvasClassName?: string;
  /** Max width of the canvas (height follows preview box) */
  maxWidth?: number;
};

/**
 * Pixel diff between two aligned previews: **past** (older) vs **present** (newer).
 * — Unchanged: dark neutral
 * — Net brighter in present → **addition** (green)
 * — Net darker in present → **deletion** (red)
 * — Similar luminance but color changed → amber (replacement / ambiguous)
 */
export function ComparePastPresentDiff({
  pastUrl,
  presentUrl,
  className = "",
  canvasClassName = "h-44",
  maxWidth = 560,
}: ComparePastPresentDiffProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [errorHint, setErrorHint] = useState<string | null>(null);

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
        const scale = Math.min(1, maxWidth / cw);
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

        const DIST = 28;
        const LUM = 18;
        const p0 = d0.data;
        const p1 = d1.data;
        const po = out.data;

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

            const dr = r1 - r0,
              dg = g1 - g0,
              db = b1 - b0,
              da = a1 - a0;
            const dist = Math.sqrt(dr * dr + dg * dg + db * db + da * da);

            const l0 = r0 + g0 + b0 + a0 * 0.25;
            const l1 = r1 + g1 + b1 + a1 * 0.25;
            const deltaL = l1 - l0;

            let R = 42,
              G = 42,
              B = 46,
              A = 255;

            if (dist < DIST) {
              /* unchanged */
            } else {
              const strength = Math.min(1, dist / 120);
              if (deltaL > LUM) {
                R = Math.round(34 + (220 - 34) * (1 - strength * 0.35));
                G = Math.round(197 + (255 - 197) * strength);
                B = Math.round(94 + (160 - 94) * (1 - strength));
              } else if (deltaL < -LUM) {
                R = Math.round(239 * 0.85 + 40 * (1 - strength));
                G = Math.round(68 + (120 - 68) * (1 - strength));
                B = Math.round(68 + (90 - 68) * (1 - strength));
              } else {
                R = Math.round(234 - 40 * strength);
                G = Math.round(179 - 20 * strength);
                B = Math.round(8 + 40 * strength);
              }
            }

            po[j] = R;
            po[j + 1] = G;
            po[j + 2] = B;
            po[j + 3] = A;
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
  }, [pastUrl, presentUrl, maxWidth]);

  if (status === "error") {
    return (
      <div
        className={`flex w-full items-center justify-center rounded border border-dashed border-[var(--esi-border)] bg-[var(--esi-surface)] px-2 text-center text-[11px] text-[var(--esi-text-muted)] ${canvasClassName} ${className}`}
      >
        {errorHint || "Diff unavailable"}
      </div>
    );
  }

  return (
    <div className={`relative w-full ${className}`}>
      {status === "loading" && (
        <div className="absolute inset-0 z-10 flex items-center justify-center rounded border border-[var(--esi-border)] bg-[var(--esi-surface)]/80 text-xs text-[var(--esi-text-muted)]">
          Building diff…
        </div>
      )}
      <canvas
        ref={canvasRef}
        className={`w-full object-contain ${canvasClassName}`}
        aria-label="Past vs present difference map"
      />
    </div>
  );
}
