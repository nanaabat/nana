"use client";

import type { CSSProperties } from "react";
import { RelationGlyph } from "@/components/landing-aba/chronicle/RelationGlyph";
import type { ChapterId } from "@/lib/copy/chapters";
import {
  CHAPTER_INK,
  chapterBranchModel,
  chapterMeta,
  edgeLit,
  nodeLit,
} from "@/lib/landing/chapter-branch-ui";
import { chapterTabletTurn, pathReveal } from "@/lib/landing/chapter-tablet-motion";

type Props = {
  chapterId: ChapterId;
  beat: number;
};

const { accent: STROKE, deep: DIM, track: TRACK, muted: MUTED } = CHAPTER_INK;

function BranchSpineSvg({ chapterId, beat }: Props) {
  const p = chapterTabletTurn(beat);
  const meta = chapterMeta(chapterId);
  const w = 340;
  const h = 108;

  if (chapterId === "inherit") {
    const y = 62;
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="esi-chapters__tm-spine-svg" aria-hidden>
        <text x={16} y={18} fontSize={7} letterSpacing="2.5" fill={MUTED} fontFamily="ui-monospace, monospace">
          {meta.spineLabel}
        </text>
        <line x1={40} y1={y} x2={300} y2={y} stroke={TRACK} strokeWidth="1.5" strokeLinecap="round" />
        <line
          x1={40}
          y1={y}
          x2={40 + edgeLit(p, 0.58) * 260}
          y2={y}
          stroke={STROKE}
          strokeWidth="1.6"
          strokeLinecap="round"
          pathLength={1}
          style={pathReveal(p, 0.06)}
        />
        {[
          { x: 52, rev: 0.08, label: "v01" },
          { x: 152, rev: 0.32, label: "v02" },
          { x: 252, rev: 0.58, label: "v03" },
        ].map(({ x, rev, label }) => (
          <g key={label} style={{ opacity: nodeLit(p, rev) }}>
            <circle cx={x} cy={y} r={5} fill={STROKE} />
            <text x={x} y={y - 14} textAnchor="middle" fontSize={7} fill={DIM} fontFamily="ui-monospace, monospace">
              {label}
            </text>
          </g>
        ))}
      </svg>
    );
  }

  if (chapterId === "rejoin") {
    const trunkY = 72;
    const soloX = 168;
    const soloY = 24;
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="esi-chapters__tm-spine-svg" aria-hidden>
        <text x={16} y={18} fontSize={7} letterSpacing="2.5" fill={MUTED} fontFamily="ui-monospace, monospace">
          {meta.spineLabel}
        </text>
        <line x1={32} y1={trunkY} x2={308} y2={trunkY} stroke={TRACK} strokeWidth="1.5" strokeLinecap="round" />
        <line
          x1={32}
          y1={trunkY}
          x2={308}
          y2={trunkY}
          stroke={STROKE}
          strokeWidth="1.4"
          strokeLinecap="round"
          style={{ opacity: edgeLit(p, 0.12) }}
        />
        <path
          d={`M 72 ${trunkY} Q 100 32 ${soloX} ${soloY + 8}`}
          fill="none"
          stroke={DIM}
          strokeWidth="1.2"
          strokeDasharray="4 4"
          pathLength={1}
          style={{ ...pathReveal(p, 0.18), opacity: edgeLit(p, 0.2) }}
        />
        <path
          d={`M ${soloX + 8} ${soloY + 10} Q 228 52 268 ${trunkY}`}
          fill="none"
          stroke={STROKE}
          strokeWidth="1.5"
          strokeLinecap="round"
          pathLength={1}
          style={{ ...pathReveal(p, 0.5), opacity: edgeLit(p, 0.55) }}
        />
        <circle cx={72} cy={trunkY} r={4} fill={STROKE} style={{ opacity: nodeLit(p, 0.06) }} />
        <circle cx={soloX} cy={soloY + 8} r={3.5} fill={STROKE} style={{ opacity: nodeLit(p, 0.34) }} />
        <circle cx={268} cy={trunkY} r={5} fill={STROKE} style={{ opacity: nodeLit(p, 0.72) }} />
      </svg>
    );
  }

  const y = 58;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="esi-chapters__tm-spine-svg" aria-hidden>
      <text x={16} y={18} fontSize={7} letterSpacing="2.5" fill={MUTED} fontFamily="ui-monospace, monospace">
        {meta.spineLabel}
      </text>
      <line
        x1={48}
        y1={y}
        x2={160}
        y2={y}
        stroke={STROKE}
        strokeWidth="1.4"
        strokeLinecap="round"
        style={{ opacity: edgeLit(p, 0.28) }}
      />
      <circle cx={170} cy={y} r={5} fill={STROKE} style={{ opacity: nodeLit(p, 0.38) }} />
      <line
        x1={182}
        y1={y}
        x2={292}
        y2={y}
        stroke={STROKE}
        strokeWidth="1.4"
        strokeLinecap="round"
        style={{ opacity: edgeLit(p, 0.52) }}
      />
      <circle cx={56} cy={y} r={3.5} fill={DIM} style={{ opacity: nodeLit(p, 0.1) }} />
      <circle cx={284} cy={y} r={4.5} fill={STROKE} style={{ opacity: nodeLit(p, 0.62) }} />
    </svg>
  );
}

export function ChapterBranchSpine({ chapterId, beat }: Props) {
  return (
    <div className="esi-chapters__tm-spine-block">
      <BranchSpineSvg chapterId={chapterId} beat={beat} />
    </div>
  );
}

export function ChapterVersionRail({ chapterId, beat }: Props) {
  const model = chapterBranchModel(chapterId);
  const p = chapterTabletTurn(beat);
  const activeIdx = model.nodes.reduce((best, n, i) => (nodeLit(p, n.reveal) > 0.55 ? i : best), 0);

  return (
    <div className="esi-chapters__tm-version-rail" role="list" aria-label="Versions">
      {model.nodes.map((node, i) => (
        <div
          key={node.id}
          role="listitem"
          className={[
            "esi-chapters__tm-version-pill",
            i === activeIdx ? "is-active" : "",
            nodeLit(p, node.reveal) > 0.15 ? "is-lit" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          style={{ "--pill-lit": nodeLit(p, node.reveal) } as CSSProperties}
        >
          <span className="esi-chapters__tm-version-pill-label">{node.label}</span>
          {node.meta ? <span className="esi-chapters__tm-version-pill-meta">{node.meta}</span> : null}
        </div>
      ))}
    </div>
  );
}

export function ChapterChronicleBar({ chapterId, beat }: Props) {
  const meta = chapterMeta(chapterId);
  const turn = chapterTabletTurn(beat);
  const version = String(Math.min(31, Math.max(1, Math.round(1 + turn * 28)))).padStart(2, "0");

  return (
    <div className="esi-chapters__tm-chronicle">
      <div className="esi-chapters__tm-chronicle-meta">
        <span className="esi-chapters__tm-chronicle-file">{meta.file}</span>
        <span className="esi-chapters__tm-chronicle-ver">v{version}</span>
      </div>
      <div className="esi-chapters__tm-chronicle-track">
        <div className="esi-chapters__tm-chronicle-rail" />
        <div className="esi-chapters__tm-chronicle-fill" style={{ width: `${turn * 100}%` }} />
        <div className="esi-chapters__tm-chronicle-needle" style={{ left: `${turn * 100}%` }} />
        {meta.stamps.map((stamp, i) => (
          <span
            key={stamp}
            className="esi-chapters__tm-chronicle-tick"
            style={{ left: `${((i + 1) / meta.stamps.length) * 88 + 6}%`, opacity: nodeLit(turn, i * 0.28 + 0.1) }}
          >
            {stamp}
          </span>
        ))}
      </div>
    </div>
  );
}

export function ChapterHero({ chapterId, beat }: Props) {
  const meta = chapterMeta(chapterId);
  const lit = chapterTabletTurn(beat);

  return (
    <header className="esi-chapters__tm-hero" style={{ "--tm-hero-lit": lit } as CSSProperties}>
      <div className="esi-chapters__tm-hero-glyph" aria-hidden>
        <RelationGlyph relation={meta.relation} size={26} />
      </div>
      <div className="esi-chapters__tm-hero-copy">
        <h3 className="esi-chapters__tm-hero-title">{meta.title}</h3>
        <p className="esi-chapters__tm-hero-teach" style={{ opacity: 0.45 + lit * 0.55 }}>
          {meta.teaching}
        </p>
      </div>
    </header>
  );
}

export function chapterTitle(chapterId: ChapterId) {
  return chapterMeta(chapterId).file;
}

export function chapterRelationLabel(chapterId: ChapterId) {
  return chapterMeta(chapterId).title;
}

/** @deprecated Use ChapterBranchSpine */
export function ChapterBranchPanel({ chapterId, beat }: Props) {
  return <ChapterBranchSpine chapterId={chapterId} beat={beat} />;
}
