"use client";

import { RelationGlyph } from "@/components/landing-aba/chronicle/RelationGlyph";
import {
  CHRONICLE_BEATS,
  CHRONICLE_RELATION_LABELS,
  edgeMidT,
  edgePath,
  LANE_LABELS,
  LANE_Y,
  TIMELINE_EDGES,
  TIMELINE_NODES,
  type ChronicleBeat,
  type ChronicleRelation,
} from "@/lib/landing/chronicle-timeline";

type Props = {
  progress: number;
  active: ChronicleBeat;
  onSelectBeat: (beat: ChronicleBeat) => void;
};

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function beatX(t: number) {
  return 72 + t * 776;
}

const RELATION_EDGE: Partial<Record<ChronicleRelation, string>> = {
  branch: "e4a",
  inherit: "e5",
  unite: "e6a",
  jump: "e7",
  restore: "e8",
  split: "e9",
};

function isHighlightEdge(edgeId: string, kind: string, active: ChronicleBeat) {
  if (edgeId === RELATION_EDGE[active.relation]) return true;
  if (active.relation === "branch" && kind === "branch") return true;
  return false;
}

const NEEDLE_Y = 168;

export function ChronicleTimelineLanes({ progress, active, onSelectBeat }: Props) {
  const lit = (t: number) => clamp01(1 - Math.abs(t - progress) * 10);

  return (
    <svg viewBox="0 0 900 188" className="esi-chronicle-tm__lanes" aria-hidden>
      <defs>
        <linearGradient id="esi-lane-lit" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="rgba(167,139,250,0.35)" />
          <stop offset="50%" stopColor="rgba(96,165,250,0.95)" />
          <stop offset="100%" stopColor="rgba(52,211,153,0.65)" />
        </linearGradient>
      </defs>

      {([0, 1, 2] as const).map((lane) => (
        <text
          key={`lbl-${lane}`}
          x="44"
          y={LANE_Y[lane] + 4}
          textAnchor="end"
          className="esi-chronicle-tm__lane-label"
        >
          {LANE_LABELS[lane]}
        </text>
      ))}

      {([0, 1, 2] as const).map((lane) => (
        <line
          key={lane}
          x1="56"
          y1={LANE_Y[lane]}
          x2="844"
          y2={LANE_Y[lane]}
          stroke="rgba(255,255,255,0.07)"
          strokeWidth="1"
          strokeDasharray="5 7"
        />
      ))}

      {TIMELINE_EDGES.map((edge) => {
        const mid = edgeMidT(edge.from, edge.to);
        const edgeLit = progress >= mid - 0.015 ? clamp01((progress - (mid - 0.015)) * 14) : 0;
        const isRelationEdge = isHighlightEdge(edge.id, edge.kind, active);
        const d = edgePath(edge.from, edge.to);
        return (
          <g key={edge.id}>
            <path
              d={d}
              fill="none"
              stroke={edgeLit > 0.05 ? "url(#esi-lane-lit)" : "rgba(255,255,255,0.14)"}
              strokeWidth={isRelationEdge ? 2.6 : edgeLit > 0.5 ? 2 : 1.2}
              strokeOpacity={0.25 + edgeLit * 0.75}
              pathLength={1}
              strokeDasharray={edge.kind === "jump" || edge.kind === "restore" ? "0.04 0.03" : 1}
              style={{ strokeDashoffset: edge.kind === "jump" || edge.kind === "restore" ? 0 : 1 - edgeLit }}
              className={isRelationEdge ? `esi-chronicle-tm__edge esi-chronicle-tm__edge--${edge.kind}` : undefined}
            />
            {isRelationEdge && edge.kind !== "main" ? (
              <circle r="4" fill="#fff" className={`esi-chronicle-tm__edge-packet esi-chronicle-tm__edge-packet--${edge.kind}`}>
                <animateMotion dur="1.8s" repeatCount="indefinite" path={d} />
              </circle>
            ) : null}
          </g>
        );
      })}

      {TIMELINE_NODES.map((node) => {
        const beat = CHRONICLE_BEATS.find((b) => b.id === node.beatId)!;
        const isActive = active.id === node.beatId && (active.lane === node.lane || node.beatId !== "b4");
        const nodeLit = lit(node.t);
        const showNode = node.beatId !== "b4" || node.lane === 0 || progress >= 0.46;
        if (!showNode) return null;

        return (
          <g key={node.id} transform={`translate(${node.x}, ${node.y})`} opacity={0.35 + nodeLit * 0.65}>
            <g
              className="esi-chronicle-tm__node-hit"
              role="button"
              tabIndex={0}
              aria-label={`${CHRONICLE_RELATION_LABELS[beat.relation]} version ${node.version}`}
              onClick={() => onSelectBeat(beat)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectBeat(beat);
                }
              }}
            >
              <rect x="-18" y="-14" width="36" height="28" rx="6" fill="transparent" />
              <rect
                x="-14"
                y="-10"
                width="28"
                height="20"
                rx="5"
                fill={isActive ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.05)"}
                stroke={isActive ? "rgba(255,255,255,0.75)" : "rgba(255,255,255,0.22)"}
                strokeWidth={isActive ? 1.8 : 1}
              />
              <text y="4" textAnchor="middle" fontSize="9" fontFamily="ui-monospace, monospace" fill="#fff" fontWeight={isActive ? 700 : 500}>
                v{String(node.version).padStart(2, "0")}
              </text>
            </g>
            {isActive ? (
              <g transform="translate(0, -26)" className={`esi-chronicle-tm__node-glyph esi-chronicle-tm__node-glyph--${beat.relation}`}>
                <RelationGlyph relation={beat.relation} size={22} />
              </g>
            ) : null}
          </g>
        );
      })}

      <line x1={beatX(0)} y1={NEEDLE_Y} x2={beatX(progress)} y2={NEEDLE_Y} stroke="rgba(255,255,255,0.8)" strokeWidth="2" strokeLinecap="round" />
      <circle cx={beatX(progress)} cy={NEEDLE_Y} r="6" fill="#fff" className="esi-chronicle-tm__needle-dot" />

      {active.relation === "jump" ? (
        <circle cx={beatX(active.t)} cy={LANE_Y[0]} r="20" fill="none" stroke="rgba(34,211,238,0.45)" strokeWidth="1.5" className="esi-chronicle-tm__jump-ring" />
      ) : null}

      {active.relation === "restore" ? (
        <circle cx={beatX(active.t)} cy={LANE_Y[0]} r="14" fill="none" stroke="rgba(74,222,128,0.5)" strokeWidth="1.2" className="esi-chronicle-tm__restore-ring" />
      ) : null}
    </svg>
  );
}
