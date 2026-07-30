"use client";

import type { WaitlistVisual } from "@/lib/pricing/waitlist-content";

type WaitlistRolloutProps = {
  visual: WaitlistVisual;
  tagline: string;
};

function DeepChronicleVisual() {
  return (
    <svg viewBox="0 0 300 72" className="esi-tm-visual esi-tm-visual--deep" aria-hidden>
      <text x="12" y="14" className="esi-tm-visual__edge-label">
        past
      </text>
      <text x="268" y="14" className="esi-tm-visual__edge-label esi-tm-visual__edge-label--now">
        NOW
      </text>
      <line x1="12" y1="40" x2="288" y2="40" className="esi-tm-visual__rail" />
      {[36, 72, 108, 144, 180, 216, 252].map((x, i) => (
        <circle
          key={x}
          cx={x}
          cy={40}
          r="5"
          className="esi-tm-visual__tick"
          style={{ animationDelay: `${i * 0.2}s` }}
        />
      ))}
      <circle cx="276" cy="40" r="7" className="esi-tm-visual__now" />
      <g className="esi-tm-visual__scrub-group">
        <line x1="276" y1="16" x2="276" y2="62" className="esi-tm-visual__scrubber" />
        <polygon points="276,12 270,20 282,20" className="esi-tm-visual__scrub-head" />
      </g>
      <path d="M48 58 H24" className="esi-tm-visual__arrow" markerEnd="url(#arrowhead)" />
      <defs>
        <marker id="arrowhead" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
          <polygon points="0 0, 6 3, 0 6" className="esi-tm-visual__arrow-head" />
        </marker>
      </defs>
    </svg>
  );
}

function SharedBranchVisual() {
  return (
    <svg viewBox="0 0 300 80" className="esi-tm-visual esi-tm-visual--branch" aria-hidden>
      <line x1="12" y1="52" x2="130" y2="52" className="esi-tm-visual__rail" />
      <path d="M130 52 C170 52 178 24 228 24 L276 24" className="esi-tm-visual__branch esi-tm-visual__branch--a" />
      <path d="M130 52 C170 52 178 72 228 72 L276 72" className="esi-tm-visual__branch esi-tm-visual__branch--b" />
      {[48, 84, 120].map((x, i) => (
        <circle key={x} cx={x} cy={52} r="4" className="esi-tm-visual__tick" style={{ animationDelay: `${i * 0.25}s` }} />
      ))}
      <circle cx="130" cy="52" r="7" className="esi-tm-visual__fork" />
      <circle cx="276" cy="52" r="7" className="esi-tm-visual__merge esi-tm-visual__merge-pulse" />
      <line x1="276" y1="24" x2="276" y2="72" className="esi-tm-visual__merge-line" />
    </svg>
  );
}

function StudioRailVisual() {
  const saves = [
    { x: 72, delay: "0s" },
    { x: 144, delay: "1.1s" },
    { x: 216, delay: "2.2s" },
  ];
  return (
    <svg viewBox="0 0 300 72" className="esi-tm-visual esi-tm-visual--studio" aria-hidden>
      <line x1="12" y1="48" x2="288" y2="48" className="esi-tm-visual__rail" />
      {[48, 96, 144, 192, 240, 276].map((x, i) => (
        <circle key={x} cx={x} cy={48} r="4" className="esi-tm-visual__tick" style={{ animationDelay: `${i * 0.15}s` }} />
      ))}
      <circle cx="276" cy="48" r="7" className="esi-tm-visual__now" />
      {saves.map((s) => (
        <g key={s.x} className="esi-tm-visual__designer" style={{ animationDelay: s.delay }}>
          <circle cx={s.x} cy={16} r="6" className="esi-tm-visual__designer-dot" />
          <line x1={s.x} y1="22" x2={s.x} y2="42" className="esi-tm-visual__save-drop" />
          <circle cx={s.x} cy={48} r="6" className="esi-tm-visual__save-hit" />
        </g>
      ))}
    </svg>
  );
}

function GovernedChronicleVisual() {
  return (
    <svg viewBox="0 0 300 72" className="esi-tm-visual esi-tm-visual--governed" aria-hidden>
      <line x1="12" y1="38" x2="288" y2="38" className="esi-tm-visual__rail" />
      {[48, 108, 168, 228].map((x, i) => (
        <g key={x}>
          <circle cx={x} cy={38} r="5" className="esi-tm-visual__tick" style={{ animationDelay: `${i * 0.3}s` }} />
          <rect x={x - 6} y={12} width="12" height="14" rx="1" className="esi-tm-visual__audit-mark" style={{ animationDelay: `${i * 0.3 + 0.2}s` }} />
        </g>
      ))}
      <circle cx="276" cy="38" r="7" className="esi-tm-visual__now" />
      <line x1="12" y1="58" x2="288" y2="58" className="esi-tm-visual__audit-rail" />
      <circle cx="72" cy="58" r="4" className="esi-tm-visual__audit-dot" style={{ animationDelay: "0.4s" }} />
      <circle cx="168" cy="58" r="4" className="esi-tm-visual__audit-dot" style={{ animationDelay: "1.2s" }} />
      <circle cx="264" cy="58" r="4" className="esi-tm-visual__audit-dot" style={{ animationDelay: "2s" }} />
    </svg>
  );
}

function OrgChronicleVisual() {
  const rows = [18, 38, 58];
  return (
    <svg viewBox="0 0 300 72" className="esi-tm-visual esi-tm-visual--org" aria-hidden>
      {rows.map((y, ri) => (
        <g key={y}>
          <line x1="12" y1={y} x2="288" y2={y} className="esi-tm-visual__rail esi-tm-visual__rail--thin" />
          {[60, 132, 204, 276].map((x, i) => (
            <circle
              key={`${y}-${x}`}
              cx={x}
              cy={y}
              r="4"
              className="esi-tm-visual__tick"
              style={{ animationDelay: `${ri * 0.4 + i * 0.12}s` }}
            />
          ))}
        </g>
      ))}
      <line x1="252" y1="10" x2="252" y2="66" className="esi-tm-visual__sync-beam" />
      <circle cx="252" cy="38" r="8" className="esi-tm-visual__sync-hub" />
    </svg>
  );
}

function RolloutVisual({ visual }: { visual: WaitlistVisual }) {
  switch (visual) {
    case "deep-chronicle":
      return <DeepChronicleVisual />;
    case "shared-branch":
      return <SharedBranchVisual />;
    case "studio-rail":
      return <StudioRailVisual />;
    case "governed-chronicle":
      return <GovernedChronicleVisual />;
    case "org-chronicle":
      return <OrgChronicleVisual />;
  }
}

export function WaitlistRollout({ visual, tagline }: WaitlistRolloutProps) {
  return (
    <div className="esi-waitlist-rollout">
      <RolloutVisual visual={visual} />
      <p className="esi-waitlist-rollout__tagline">{tagline}</p>
    </div>
  );
}
