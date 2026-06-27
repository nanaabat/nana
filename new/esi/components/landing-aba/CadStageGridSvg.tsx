/** Inline SVG grid matching CAD stage spacing — no fills, lines only. */
export function CadStageGridSvg() {
  return (
    <g className="esi-sm-cad-stage-grid" aria-hidden>
      {Array.from({ length: 24 }, (_, i) => (
        <line
          key={`sg-v-${i}`}
          x1={128 + i * 40}
          y1={78}
          x2={128 + i * 40}
          y2={522}
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={1}
          strokeDasharray="2 6"
        />
      ))}
      {Array.from({ length: 11 }, (_, i) => (
        <line
          key={`sg-h-${i}`}
          x1={128}
          y1={82 + i * 40}
          x2={1072}
          y2={82 + i * 40}
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={1}
          strokeDasharray="2 6"
        />
      ))}
    </g>
  );
}
