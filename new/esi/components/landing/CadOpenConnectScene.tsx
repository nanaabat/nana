/**
 * Phases 0–2 — one continuous beat: field → hover CAD → click → workspace bloom →
 * chronicle thread to Esi. Layers are choreographed so pointer exits before the shell opens.
 */
import type { CSSProperties, ReactNode } from "react";

const CAD_STAGE_GX = 128;
const CAD_STAGE_TOP = 78;
const TILE = { x: 482, y: 448, w: 236, h: 78, cx: 600, cy: 487 };
const CHRONICLE = { cx: 198, cy: 300, r: 72 };
/** CAD tile center → chronicle spindle — long elegant arc. */
const THREAD_D = `M ${TILE.cx} ${TILE.cy} C 548 472, 412 368, ${CHRONICLE.cx + 52} ${CHRONICLE.cy + 8} S 228 302, ${CHRONICLE.cx + 18} ${CHRONICLE.cy}`;

function ChronicleSpindle() {
  const { cx, cy, r } = CHRONICLE;
  const ticks = Array.from({ length: 24 }, (_, i) => i * 15);
  return (
    <g className="esi-sm-oc-chronicle" transform={`translate(${cx}, ${cy})`}>
      <circle r={r} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth={1} />
      <circle r={r - 18} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={1} strokeDasharray="2 8" />
      <circle r={r - 36} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth={0.9} />
      {ticks.map((deg) => {
        const rad = ((deg - 90) * Math.PI) / 180;
        const inner = r - 44;
        const outer = r - 8;
        const major = deg % 90 === 0;
        return (
          <line
            key={deg}
            x1={Math.cos(rad) * inner}
            y1={Math.sin(rad) * inner}
            x2={Math.cos(rad) * outer}
            y2={Math.sin(rad) * outer}
            stroke={major ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.18)"}
            strokeWidth={major ? 1.2 : 0.8}
          />
        );
      })}
      <line x1={0} y1={0} x2={0} y2={-r + 28} stroke="rgba(255,255,255,0.42)" strokeWidth={1} strokeLinecap="round" />
      <circle r={4.5} fill="rgba(255,255,255,0.95)" className="esi-sm-oc-chronicle-core" />
      <circle r={14} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth={0.8} className="esi-sm-oc-chronicle-pulse" />
      <text y={r + 22} textAnchor="middle" fontSize={8} letterSpacing={3.2} fill="rgba(255,255,255,0.48)">
        CHRONICLE
      </text>
      <text y={r + 36} textAnchor="middle" fontSize={7} letterSpacing={2} fill="rgba(255,255,255,0.32)">
        TIME MACHINE
      </text>
    </g>
  );
}

function CadTile() {
  return (
    <g className="esi-sm-oc-tile">
      <rect
        x={TILE.x}
        y={TILE.y}
        width={TILE.w}
        height={TILE.h}
        rx={16}
        fill="rgba(10,12,16,0.96)"
        stroke="rgba(255,255,255,0.26)"
        strokeWidth={1.2}
      />
      <rect x={TILE.x + 2} y={TILE.y + 2} width={TILE.w - 4} height={20} rx={10} fill="rgba(255,255,255,0.05)" />
      <g transform={`translate(${TILE.x + 30}, ${TILE.y + 22})`}>
        <path
          d="M 12 50 L 12 30 L 24 22 L 36 30 L 36 50 L 24 58 Z"
          fill="none"
          stroke="rgba(255,255,255,0.88)"
          strokeWidth={1.2}
        />
        <line x1="24" y1="22" x2="24" y2="58" stroke="rgba(255,255,255,0.72)" strokeWidth={1} />
        <line x1="12" y1="30" x2="24" y2="38" stroke="rgba(255,255,255,0.62)" strokeWidth={1} />
        <line x1="36" y1="30" x2="24" y2="38" stroke="rgba(255,255,255,0.62)" strokeWidth={1} />
      </g>
      <text x={TILE.x + 76} y={TILE.y + 45} fontSize={11} letterSpacing={3} fill="rgba(255,255,255,0.82)" fontFamily="var(--esi-font-mono)">
        CAD SOFTWARE
      </text>
      <rect
        className="esi-sm-oc-tile-hover-ring"
        x={TILE.x - 4}
        y={TILE.y - 4}
        width={TILE.w + 8}
        height={TILE.h + 8}
        rx={18}
        fill="none"
        stroke="rgba(255,255,255,0.5)"
        strokeWidth={1}
      />
    </g>
  );
}

function WorkspaceShell() {
  return (
    <g className="esi-sm-oc-workspace" aria-hidden>
      <rect
        x={CAD_STAGE_GX}
        y={CAD_STAGE_TOP}
        width={944}
        height={444}
        rx={20}
        fill="none"
        stroke="rgba(255,255,255,0.2)"
        strokeWidth={1.1}
      />
      <g className="esi-sm-oc-workspace-grid">
        {Array.from({ length: 24 }, (_, i) => (
          <line
            key={`wg-v-${i}`}
            x1={128 + i * 40}
            y1={78}
            x2={128 + i * 40}
            y2={522}
            stroke="rgba(255,255,255,0.07)"
            strokeWidth={1}
            strokeDasharray="2 6"
          />
        ))}
        {Array.from({ length: 11 }, (_, i) => (
          <line
            key={`wg-h-${i}`}
            x1={128}
            y1={82 + i * 40}
            x2={1072}
            y2={82 + i * 40}
            stroke="rgba(255,255,255,0.07)"
            strokeWidth={1}
            strokeDasharray="2 6"
          />
        ))}
      </g>
      <text x={600} y={108} textAnchor="middle" fontSize={8} letterSpacing={2.8} fill="rgba(255,255,255,0.38)">
        WORKSPACE · BLANK CANVAS
      </text>
    </g>
  );
}

export function OpenConnectFrame({ children }: { children: ReactNode }) {
  return (
    <div
      className="esi-landing__sm-scene esi-landing__sm-scene--open-connect"
      style={
        {
          opacity:
            "clamp(0, calc(var(--esi-sm-p0) + var(--esi-sm-p1) + var(--esi-sm-p2) - var(--esi-sm-p3) * 0.94), 1)",
        } as CSSProperties
      }
      aria-hidden
    >
      {children}
    </div>
  );
}

export function CadOpenConnectScene() {
  return (
    <>
      <defs>
        <linearGradient id="esi-oc-thread-grad" x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.92)" />
          <stop offset="55%" stopColor="rgba(255,255,255,0.58)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0.28)" />
        </linearGradient>
        <filter id="esi-oc-thread-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="1.8" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <ChronicleSpindle />

      <g className="esi-sm-oc-thread" aria-hidden>
        <path
          className="esi-sm-oc-thread-ghost"
          d={THREAD_D}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={1}
        />
        <path
          className="esi-sm-oc-thread-line"
          pathLength={1}
          d={THREAD_D}
          fill="none"
          stroke="url(#esi-oc-thread-grad)"
          strokeWidth={1.35}
          strokeLinecap="round"
          filter="url(#esi-oc-thread-glow)"
        />
        <circle className="esi-sm-oc-thread-node esi-sm-oc-thread-node--cad" cx={TILE.cx} cy={TILE.cy} r={4} />
        <circle className="esi-sm-oc-thread-node esi-sm-oc-thread-node--esi" cx={CHRONICLE.cx + 18} cy={CHRONICLE.cy} r={4.5} />
        <circle className="esi-sm-oc-thread-pulse" r={3}>
          <animateMotion dur="2.2s" repeatCount="indefinite" path={THREAD_D} />
        </circle>
      </g>

      <WorkspaceShell />
      <CadTile />

      <g className="esi-sm-oc-pointer" aria-hidden>
        <circle className="esi-sm-oc-pointer-halo" cx={8} cy={8} r={20} />
        <circle className="esi-sm-oc-pointer-core" cx={8} cy={8} r={7.5} />
      </g>

      <text
        className="esi-sm-oc-sync-label"
        x={420}
        y={318}
        textAnchor="middle"
        fontSize={9}
        letterSpacing={2.4}
        fill="rgba(255,255,255,0.72)"
      >
        SYNCED TO ESI
      </text>
    </>
  );
}
