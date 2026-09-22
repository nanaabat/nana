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

function parseCssColor(raw: string): Rgb | null {
  const v = String(raw || "").trim();
  if (!v) return null;
  if (v.startsWith("#")) {
    const hex = v.slice(1);
    const full =
      hex.length === 3
        ? hex
            .split("")
            .map((c) => c + c)
            .join("")
        : hex.length >= 6
          ? hex.slice(0, 6)
          : "";
    if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
    return {
      r: parseInt(full.slice(0, 2), 16),
      g: parseInt(full.slice(2, 4), 16),
      b: parseInt(full.slice(4, 6), 16),
    };
  }
  const m = v.match(/rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)/i);
  if (!m) return null;
  return {
    r: Math.round(Number(m[1])),
    g: Math.round(Number(m[2])),
    b: Math.round(Number(m[3])),
  };
}

/** Vault / ESI theme tokens so the color map matches light and dark vault chrome. */
function readVaultDiffPalette(el: HTMLElement): {
  unchanged: Rgb;
  add: Rgb;
  del: Rgb;
  chg: Rgb;
} {
  const cs = getComputedStyle(el);
  const bg = parseCssColor(cs.getPropertyValue("--esi-bg")) ?? { r: 26, g: 26, b: 28 };
  const surface =
    parseCssColor(cs.getPropertyValue("--esi-surface")) ?? { r: 37, g: 37, b: 38 };
  const add =
    parseCssColor(cs.getPropertyValue("--esi-success")) ?? { r: 34, g: 197, b: 94 };
  const del =
    parseCssColor(cs.getPropertyValue("--esi-error")) ?? { r: 239, g: 68, b: 68 };
  const chg =
    parseCssColor(cs.getPropertyValue("--esi-warning")) ?? { r: 234, g: 179, b: 8 };
  return {
    unchanged: {
      r: Math.round(bg.r * 0.55 + surface.r * 0.45),
      g: Math.round(bg.g * 0.55 + surface.g * 0.45),
      b: Math.round(bg.b * 0.55 + surface.b * 0.45),
    },
    add,
    del,
    chg,
  };
}

function mix(a: Rgb, b: Rgb, t: number): Rgb {
  const u = Math.min(1, Math.max(0, t));
  return {
    r: Math.round(a.r + (b.r - a.r) * u),
    g: Math.round(a.g + (b.g - a.g) * u),
    b: Math.round(a.b + (b.b - a.b) * u),
  };
}

/**
 * Pixel diff between two aligned previews: **past** (older / A) vs **present** (newer / B).
 * Unchanged: vault surface mix
 * Net brighter in present → **addition** (--esi-success)
 * Net darker in present → **deletion** (--esi-error)
 * Similar luminance but color changed → (--esi-warning)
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
    const shell = shellRef.current;
    if (!canvas || !shell || !pastUrl || !presentUrl) return;

    let cancelled = false;
    setStatus("loading");
    setErrorHint(null);
    const palette = readVaultDiffPalette(shell);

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

            let paint = palette.unchanged;
            if (dist >= DIST) {
              const strength = Math.min(1, dist / 120);
              if (deltaL > LUM) {
                paint = mix(palette.unchanged, palette.add, 0.55 + strength * 0.45);
              } else if (deltaL < -LUM) {
                paint = mix(palette.unchanged, palette.del, 0.55 + strength * 0.45);
              } else {
                paint = mix(palette.unchanged, palette.chg, 0.5 + strength * 0.5);
              }
            }

            po[j] = paint.r;
            po[j + 1] = paint.g;
            po[j + 2] = paint.b;
            po[j + 3] = 255;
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
        aria-label="A vs B difference map: green added, red removed"
      />
    </div>
  );
}
