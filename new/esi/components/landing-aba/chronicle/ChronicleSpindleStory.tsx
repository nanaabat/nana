"use client";

import { LaptopCadWireframe } from "@/components/landing-aba/chronicle/LaptopCadWireframe";
import { RelationGlyph } from "@/components/landing-aba/chronicle/RelationGlyph";
import {
  CHRONICLE_BEATS,
  CHRONICLE_RELATION_LABELS,
  cadForNode,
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
  if (active.relation === "split" && kind === "split") return true;
  return false;
}

function nodeVisible(nodeId: string, progress: number) {
  if (nodeId === "n4b" || nodeId === "n5") return progress >= 0.44;
  if (nodeId === "n9b") return progress >= 0.86;
  return true;
}

const NEEDLE_Y = 430;
const VIEW_H = 460;

/** Unified spindle — CAD nodes on lanes, edges tell the story, needle is time. */
export function ChronicleSpindleStory({ progress, active, onSelectBeat }: Props) {
  const lit = (t: number) => clamp01(1 - Math.abs(t - progress) * 9);
  const needleX = beatX(progress);

  return (
    <svg viewBox={`0 0 900 ${VIEW_H}`} className="esi-chronicle-tm__spindle" aria-hidden>
      <defs>
        <linearGradient id="esi-spindle-lit" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#f472b6" />
          <stop offset="35%" stopColor="#c084fc" />
          <stop offset="65%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#ff5722" />
        </linearGradient>
        <linearGradient id="esi-spindle-needle" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="rgba(255,87,34,0.9)" />
          <stop offset="50%" stopColor="rgba(255,255,255,0.5)" />
          <stop offset="100%" stopColor="rgba(34,211,238,0.35)" />
        </linearGradient>
      </defs>

      {([0, 1, 2] as const).map((lane) => (
        <text key={`lbl-${lane}`} x="44" y={LANE_Y[lane] + 5} textAnchor="end" className="esi-chronicle-tm__lane-label">
          {LANE_LABELS[lane]}
        </text>
      ))}

      {([0, 1, 2] as const).map((lane) => (
        <line
          key={`lane-${lane}`}
          x1="56"
          y1={LANE_Y[lane]}
          x2="844"
          y2={LANE_Y[lane]}
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1.5"
          strokeDasharray="6 8"
        />
      ))}

      {/* Time needle — spindle through all lanes */}
      <line
        x1={needleX}
        y1={48}
        x2={needleX}
        y2={NEEDLE_Y - 12}
        stroke="url(#esi-spindle-needle)"
        strokeWidth="2.5"
        strokeLinecap="round"
        className="esi-chronicle-tm__spindle-needle"
      />

      {TIMELINE_EDGES.map((edge) => {
        const mid = edgeMidT(edge.from, edge.to);
        const edgeLit = progress >= mid - 0.015 ? clamp01((progress - (mid - 0.015)) * 14) : 0;
        const isRelationEdge = isHighlightEdge(edge.id, edge.kind, active);
        const d = edgePath(edge.from, edge.to);
        const isBack = edge.kind === "jump" || edge.kind === "restore";
        return (
          <g key={edge.id}>
            <path
              d={d}
              fill="none"
              stroke={edgeLit > 0.05 ? "url(#esi-spindle-lit)" : "rgba(255,255,255,0.16)"}
              strokeWidth={isRelationEdge ? 3.2 : edgeLit > 0.5 ? 2.2 : 1.4}
              strokeOpacity={0.3 + edgeLit * 0.7}
              pathLength={1}
              strokeDasharray={isBack ? "0.05 0.04" : 1}
              style={{ strokeDashoffset: isBack ? 0 : 1 - edgeLit }}
              className={isRelationEdge ? `esi-chronicle-tm__edge esi-chronicle-tm__edge--${edge.kind}` : undefined}
            />
            {isRelationEdge && edge.kind !== "main" ? (
              <circle r="5" fill="#fff" className={`esi-chronicle-tm__edge-packet esi-chronicle-tm__edge-packet--${edge.kind}`}>
                <animateMotion dur="1.6s" repeatCount="indefinite" path={d} />
              </circle>
            ) : null}
          </g>
        );
      })}

      {TIMELINE_NODES.map((node) => {
        if (!nodeVisible(node.id, progress)) return null;
        const beat = CHRONICLE_BEATS.find((b) => b.id === node.beatId)!;
        const isActive =
          active.id === node.beatId && (active.lane === node.lane || node.beatId !== "b4" || node.lane === 0);
        const nodeLit = lit(node.t);
        const cad = cadForNode(node.id, beat);
        const w = isActive ? 118 : 96;
        const h = isActive ? 76 : 62;

        return (
          <g
            key={node.id}
            transform={`translate(${node.x}, ${node.y})`}
            opacity={0.4 + nodeLit * 0.6}
            className={isActive ? "esi-chronicle-tm__cad-node is-active" : "esi-chronicle-tm__cad-node"}
          >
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
              <rect x={-w / 2 - 12} y={-h / 2 - 22} width={w + 24} height={h + 30} rx="10" fill="transparent" />
              <rect
                x={-w / 2}
                y={-h / 2 - 14}
                width={w}
                height={h + 16}
                rx="8"
                fill={isActive ? "rgba(0,0,0,0.35)" : "rgba(0,0,0,0.2)"}
                stroke={isActive ? "rgba(255,255,255,0.85)" : "rgba(255,255,255,0.25)"}
                strokeWidth={isActive ? 2 : 1}
                className="esi-chronicle-tm__cad-node-bg"
              />
              <foreignObject x={-w / 2} y={-h / 2 - 10} width={w} height={h}>
                <div className="esi-chronicle-tm__cad-node-inner">
                  <LaptopCadWireframe
                    variant={cad.variant}
                    stage={cad.stage}
                    lit={nodeLit}
                    compact
                    idSuffix={node.id}
                  />
                </div>
              </foreignObject>
              <text
                y={h / 2 + 6}
                textAnchor="middle"
                fontSize="9"
                fontFamily="ui-monospace, monospace"
                fill="#fff"
                fontWeight={isActive ? 700 : 500}
              >
                v{String(node.version).padStart(2, "0")}
              </text>
            </g>
            {isActive ? (
              <g transform={`translate(0, ${-h / 2 - 28})`} className={`esi-chronicle-tm__node-glyph esi-chronicle-tm__node-glyph--${beat.relation}`}>
                <RelationGlyph relation={beat.relation} size={24} />
              </g>
            ) : null}
          </g>
        );
      })}

      {/* Spindle scrub rail */}
      <line x1={beatX(0)} y1={NEEDLE_Y} x2={beatX(1)} y2={NEEDLE_Y} stroke="rgba(255,255,255,0.25)" strokeWidth="3" strokeLinecap="round" />
      <line x1={beatX(0)} y1={NEEDLE_Y} x2={needleX} y2={NEEDLE_Y} stroke="url(#esi-spindle-lit)" strokeWidth="3" strokeLinecap="round" />
      <circle cx={needleX} cy={NEEDLE_Y} r="9" fill="#fff" stroke="#ff5722" strokeWidth="3" className="esi-chronicle-tm__needle-dot" />

      {active.relation === "jump" ? (
        <circle cx={beatX(active.t)} cy={LANE_Y[0]} r="24" fill="none" stroke="rgba(34,211,238,0.55)" strokeWidth="2" className="esi-chronicle-tm__jump-ring" />
      ) : null}
      {active.relation === "restore" ? (
        <circle cx={beatX(active.t)} cy={LANE_Y[0]} r="18" fill="none" stroke="rgba(74,222,128,0.55)" strokeWidth="1.8" className="esi-chronicle-tm__restore-ring" />
      ) : null}
    </svg>
  );
}
