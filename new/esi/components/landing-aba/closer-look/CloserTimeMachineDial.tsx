"use client";

import { TIME_MACHINE_BRAND } from "@/lib/copy/time-machine";
import { DEG_PER_VERSION } from "@/lib/time-machine/spindle";

const CX = 200;
const CY = 200;
const R_PHASE = 178;
const R_TICK = 158;
const R_MOMENT = 128;
const R_INNER = 72;

function polar(deg: number, r: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [CX + Math.cos(rad) * r, CY + Math.sin(rad) * r] as const;
}

function trailArc(toIdx: number) {
  if (toIdx <= 0) return "";
  const startDeg = -90;
  const endDeg = toIdx * DEG_PER_VERSION - 90 + 10;
  const [x1, y1] = polar(startDeg + 90, R_MOMENT - 6);
  const [x2, y2] = polar(endDeg + 90, R_MOMENT - 6);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${R_MOMENT - 6} ${R_MOMENT - 6} 0 ${large} 1 ${x2} ${y2}`;
}

type Props = {
  activeIdx: number;
};

/** Readable Chronicle dial for closer look — high contrast, labeled saves. */
export function CloserTimeMachineDial({ activeIdx }: Props) {
  const idx = Math.max(0, Math.min(11, activeIdx));
  const stamp = `v${String(idx + 1).padStart(2, "0")}`;
  const phase = Math.floor(idx / 3) % 4;
  const handDeg = idx * DEG_PER_VERSION;

  return (
    <svg viewBox="0 0 400 400" className="esi-closer-tm-dial" aria-hidden>
      <defs>
        <filter id="esi-tm-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {/* Phase ring */}
      <circle cx={CX} cy={CY} r={R_PHASE} fill="none" stroke="currentColor" strokeOpacity={0.14} strokeWidth={1} />
      {TIME_MACHINE_BRAND.phases.map((label, i) => {
        const [x, y] = polar(i * 90, R_PHASE - 20);
        const lit = i === phase;
        return (
          <text
            key={label}
            x={x}
            y={y}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={lit ? 11 : 9}
            letterSpacing={lit ? 3 : 2.4}
            fill="currentColor"
            fillOpacity={lit ? 1 : 0.38}
            fontFamily="ui-monospace, monospace"
          >
            {label}
          </text>
        );
      })}

      {/* Tick ring */}
      <circle cx={CX} cy={CY} r={R_TICK} fill="none" stroke="currentColor" strokeOpacity={0.22} strokeWidth={1.2} />
      {Array.from({ length: 72 }, (_, i) => {
        const angle = (i * 360) / 72;
        const major = i % 18 === 0;
        const long = i % 6 === 0;
        const inner = major ? R_TICK - 18 : long ? R_TICK - 11 : R_TICK - 5;
        const [x1, y1] = polar(angle, inner);
        const [x2, y2] = polar(angle, R_TICK);
        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="currentColor"
            strokeOpacity={major ? 0.85 : long ? 0.45 : 0.16}
            strokeWidth={major ? 1.6 : 1}
            strokeLinecap="round"
          />
        );
      })}

      {/* Moment ring + trail */}
      <circle
        cx={CX}
        cy={CY}
        r={R_MOMENT}
        fill="none"
        stroke="currentColor"
        strokeOpacity={0.12}
        strokeWidth={1}
        strokeDasharray="2 6"
      />
      {idx > 0 ? (
        <>
          <path
            d={trailArc(idx)}
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.35}
            strokeWidth={2}
            strokeLinecap="round"
            className="esi-closer-tm-dial__trail"
          />
          <path
            d={trailArc(idx)}
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.95}
            strokeWidth={3.5}
            strokeLinecap="round"
            className="esi-closer-tm-dial__trail-accent"
          />
        </>
      ) : null}

      {/* Twelve saves */}
      {Array.from({ length: 12 }, (_, i) => {
        const angle = i * DEG_PER_VERSION;
        const [x, y] = polar(angle, R_MOMENT);
        const isActive = i === idx;
        const passed = i <= idx;
        const label = `v${String(i + 1).padStart(2, "0")}`;
        return (
          <g key={i} transform={`translate(${x} ${y})`} filter={isActive ? "url(#esi-tm-glow)" : undefined}>
            <circle
              r={isActive ? 26 : 16}
              fill={isActive ? "currentColor" : "none"}
              fillOpacity={isActive ? 0.08 : 0}
              stroke="currentColor"
              strokeOpacity={isActive ? 1 : passed ? 0.5 : 0.22}
              strokeWidth={isActive ? 2.2 : 1.2}
              className={isActive ? "esi-closer-tm-dial__node--active" : undefined}
            />
            <text
              y={isActive ? 4 : 3.5}
              textAnchor="middle"
              fontSize={isActive ? 9 : 7}
              fontWeight={isActive ? 600 : 400}
              letterSpacing={0.6}
              fill="currentColor"
              fillOpacity={isActive ? 1 : passed ? 0.75 : 0.38}
              fontFamily="ui-monospace, monospace"
            >
              {label}
            </text>
          </g>
        );
      })}

      {/* Scrub hand */}
      <g
        className="esi-closer-tm-dial__hand"
        style={{
          transform: `rotate(${handDeg}deg)`,
          transformOrigin: `${CX}px ${CY}px`,
        }}
      >
        <line
          x1={CX}
          y1={CY}
          x2={CX}
          y2={CY - R_MOMENT + 36}
          stroke="currentColor"
          strokeOpacity={0.35}
          strokeWidth={1.2}
          strokeDasharray="3 4"
        />
        <path
          d={`M ${CX - 8} ${CY - R_INNER + 4} L ${CX + 8} ${CY - R_INNER + 4} L ${CX} ${CY - R_MOMENT + 18} Z`}
          fill="currentColor"
          fillOpacity={0.98}
        />
      </g>

      {/* Hub + stamp */}
      <circle cx={CX} cy={CY} r={R_INNER} fill="none" stroke="currentColor" strokeOpacity={0.2} strokeWidth={1} />
      <circle cx={CX} cy={CY} r={44} fill="currentColor" fillOpacity={0.06} stroke="currentColor" strokeOpacity={0.25} />
      <text
        x={CX}
        y={CY - 6}
        textAnchor="middle"
        fontSize={8}
        letterSpacing={3}
        fill="currentColor"
        fillOpacity={0.55}
        fontFamily="ui-monospace, monospace"
      >
        CHRONICLE
      </text>
      <text
        x={CX}
        y={CY + 14}
        textAnchor="middle"
        fontSize={15}
        fontWeight={600}
        letterSpacing={2}
        fill="currentColor"
        fontFamily="ui-monospace, monospace"
        className="esi-closer-tm-dial__stamp"
      >
        {stamp}
      </text>
    </svg>
  );
}
