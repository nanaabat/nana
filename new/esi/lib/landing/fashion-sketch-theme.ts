/** Couture sketch field editorial ink on paper (light) or charcoal CAD (dark). */

export type FashionSketchPalette = {
  ink: string;
  inkLight: string;
  label: string;
  fillPaper: string;
  paper: string | null;
  gridLine: string;
};

export function isFashionSketchDark(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.dataset.esiTheme === "dark";
}

export function fashionSketchPalette(): FashionSketchPalette {
  if (isFashionSketchDark()) {
    return {
      ink: "rgba(245, 245, 247, 0.92)",
      inkLight: "rgba(245, 245, 247, 0.38)",
      label: "rgba(161, 161, 166, 0.92)",
      fillPaper: "transparent",
      /* Transparent — only ink strokes; site monitor is the background */
      paper: null,
      gridLine: "transparent",
    };
  }
  return {
    ink: "#2c2c2c",
    inkLight: "rgba(44,44,44,0.32)",
    label: "rgba(44,44,44,0.5)",
    fillPaper: "transparent",
    /* Transparent on light too — no paper fill behind strokes */
    paper: null,
    gridLine: "transparent",
  };
}

export type FashionSketchWashes = {
  lavender: string;
  lavenderStroke: string;
  skin: string;
  skinStroke: string;
  darkFabric: string;
  blackFill: string;
  whiteSoft: string;
  whiteStrong: string;
  skinWarm: string;
  skinWarmStroke: string;
  waistSeam: string;
  headFill: string;
  goldFill: string;
  redFill: string;
  redStroke: string;
};

export function fashionSketchWashes(): FashionSketchWashes {
  if (isFashionSketchDark()) {
    return {
      lavender: "rgba(196, 178, 210, 0.22)",
      lavenderStroke: "rgba(196, 178, 210, 0.38)",
      skin: "rgba(210, 165, 130, 0.28)",
      skinStroke: "rgba(210, 165, 130, 0.22)",
      darkFabric: "rgba(255, 255, 255, 0.12)",
      blackFill: "rgba(255, 255, 255, 0.08)",
      whiteSoft: "rgba(255, 255, 255, 0.15)",
      whiteStrong: "rgba(255, 255, 255, 0.22)",
      skinWarm: "rgba(210, 165, 130, 0.28)",
      skinWarmStroke: "rgba(210, 165, 130, 0.2)",
      waistSeam: "rgba(245, 245, 247, 0.22)",
      headFill: "rgba(255, 255, 255, 0.06)",
      goldFill: "rgba(218, 165, 32, 0.45)",
      redFill: "rgba(220, 38, 38, 0.42)",
      redStroke: "#ef4444",
    };
  }
  return {
    lavender: "rgba(196,178,210,0.42)",
    lavenderStroke: "rgba(196,178,210,0.2)",
    skin: "rgba(210,165,130,0.35)",
    skinStroke: "rgba(210,165,130,0.2)",
    darkFabric: "rgba(28,28,28,0.72)",
    blackFill: "rgba(15,15,15,0.85)",
    whiteSoft: "rgba(245,245,245,0.5)",
    whiteStrong: "rgba(255,255,255,0.85)",
    skinWarm: "rgba(120,82,58,0.38)",
    skinWarmStroke: "rgba(120,82,58,0.15)",
    waistSeam: "rgba(26,26,26,0.22)",
    headFill: "rgba(30,30,30,0.08)",
    goldFill: "rgba(218,165,32,0.55)",
    redFill: "rgba(220,38,38,0.45)",
    redStroke: "#b91c1c",
  };
}

/** Hand-drawn editorial ink watercolor fills on light and dark. */
export function fashionSketchStroke() {
  if (isFashionSketchDark()) {
    return { roughness: 1.35, bowing: 1.25, strokeWidth: 1.55, wireframeOnly: false };
  }
  return { roughness: 2.05, bowing: 1.75, strokeWidth: 1.85, wireframeOnly: false };
}

export function roughInkStyle() {
  const { ink } = fashionSketchPalette();
  const s = fashionSketchStroke();
  return { stroke: ink, roughness: s.roughness, bowing: s.bowing, strokeWidth: s.strokeWidth };
}

export function roughLightStyle() {
  const { inkLight } = fashionSketchPalette();
  const s = fashionSketchStroke();
  return {
    stroke: inkLight,
    roughness: s.roughness * 0.75,
    bowing: s.bowing,
    strokeWidth: s.strokeWidth * 0.8,
  };
}

export function roughFillStyle(fill: string) {
  const { ink } = fashionSketchPalette();
  const s = fashionSketchStroke();
  return {
    stroke: ink,
    roughness: s.roughness,
    bowing: s.bowing,
    strokeWidth: s.strokeWidth,
    fill: s.wireframeOnly ? "transparent" : fill,
    fillStyle: "solid" as const,
  };
}

export function fashionSketchLabelFont() {
  if (isFashionSketchDark()) {
    return "600 11px -apple-system, BlinkMacSystemFont, 'SF Pro Text', system-ui, sans-serif";
  }
  return "italic 13px Georgia, 'Times New Roman', serif";
}

export function clearFashionSketchCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
) {
  const palette = fashionSketchPalette();
  ctx.clearRect(0, 0, width, height);
  if (!palette.paper) return;

  ctx.fillStyle = palette.paper;
  ctx.fillRect(0, 0, width, height);
}
