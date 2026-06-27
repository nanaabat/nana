/**
 * Explore — CAD scenes inside one consistent viewport shell.
 */

import {
  CadViewport,
  CloserSceneShell,
  FeatureCar,
  INK,
  LiveCursor,
  StatusPill,
} from "@/components/landing-aba/LandingCloserCad";
import { BranchExploreDiagram, MergeCombineDiagram } from "@/components/landing-aba/LandingMergeCarGraphic";

const VB = "0 0 600 340";
const VIEW = { x: 36, y: 88, w: 528, h: 228 };
const CX = VIEW.x + VIEW.w / 2;
const CY = VIEW.y + VIEW.h / 2 + 6;

export function CaptureScene() {
  return (
    <svg viewBox={VB} className="esi-cl-scene h-full w-full" aria-hidden>
      <CloserSceneShell pill="SAVED · v04" timelineIndex={3} timelineAnimate>
        <CadViewport {...VIEW} file="project.cad">
          <g className="esi-cl-car-draw">
            <FeatureCar cx={CX} cy={CY} scale={1.42} feature="both" angular />
          </g>
        </CadViewport>
      </CloserSceneShell>
    </svg>
  );
}

export function CollaborateScene() {
  return (
    <svg viewBox={VB} className="esi-cl-scene h-full w-full" aria-hidden>
      <CloserSceneShell pill="LIVE · 2 EDITORS" timelineIndex={8}>
        <CadViewport {...VIEW} file="project.cad" presence="YOU + ALEX">
          <FeatureCar cx={CX} cy={CY} scale={1.38} feature="door" angular />
          <g className="esi-cl-collab-window">
            <rect
              x={CX - 18}
              y={CY - 52}
              width={52}
              height={28}
              rx={3}
              fill="rgba(255,255,255,0.08)"
              stroke={INK}
              strokeWidth="2"
            />
          </g>
          <LiveCursor x={CX + 88} y={CY - 12} name="ALEX" labelX={CX + 118} labelY={CY - 38} />
          <g className="esi-cl-collab-toast" transform={`translate(${VIEW.x + VIEW.w - 168}, ${VIEW.y + 12})`}>
            <rect width={156} height={44} rx={8} fill="rgba(12,14,18,0.92)" stroke="rgba(255,255,255,0.22)" />
            <circle cx={14} cy={22} r={4} fill="rgba(255,255,255,0.95)" className="esi-cl-pulse" />
            <text x={26} y={18} fontSize="8.5" fontWeight={600} fill="rgba(255,255,255,0.95)">
              Alex added a window
            </text>
            <text x={26} y={32} fontSize="7.5" letterSpacing="1.2" fill="rgba(255,255,255,0.5)">
              Same file · your screen
            </text>
          </g>
        </CadViewport>
      </CloserSceneShell>
    </svg>
  );
}

export function BranchScene() {
  return (
    <svg viewBox={VB} className="esi-cl-scene h-full w-full" aria-hidden>
      <CloserSceneShell pill="2 BRANCHES" timelineIndex={5} timelineBranches>
        <g className="esi-cl-diagram" transform="translate(0, 52)">
          <BranchExploreDiagram variant="closer" />
        </g>
      </CloserSceneShell>
    </svg>
  );
}

export function MergeScene() {
  return (
    <svg viewBox={VB} className="esi-cl-scene h-full w-full" aria-hidden>
      <CloserSceneShell pill="MERGE OR KEEP" timelineIndex={9}>
        <g className="esi-cl-diagram" transform="translate(0, 48)">
          <MergeCombineDiagram variant="closer" />
        </g>
      </CloserSceneShell>
    </svg>
  );
}

export function CompareScene() {
  const paneW = 248;
  const paneH = 228;
  const leftX = 36;
  const rightX = 316;
  const carY = CY;

  return (
    <svg viewBox={VB} className="esi-cl-scene h-full w-full" aria-hidden>
      <CloserSceneShell pill="14 CHANGES" timelineIndex={7}>
        <CadViewport x={leftX} y={VIEW.y} w={paneW} h={paneH} file="v05.cad">
          <FeatureCar cx={leftX + paneW / 2} cy={carY} scale={1.22} feature="base" roof="boxy" bright={false} angular />
        </CadViewport>
        <CadViewport x={rightX} y={VIEW.y} w={paneW} h={paneH} file="v08.cad">
          <FeatureCar cx={rightX + paneW / 2} cy={carY} scale={1.22} feature="both" roof="base" angular />
        </CadViewport>
        <line
          className="esi-cl-compare-split"
          x1={300}
          y1={VIEW.y + 14}
          x2={300}
          y2={VIEW.y + paneH - 14}
          stroke="rgba(255,255,255,0.35)"
          strokeWidth="1"
          strokeDasharray="4 5"
        />
        <g className="esi-cl-compare-diffs">
          {[118, 152, 186, 220].map((y, i) => (
            <g key={i}>
              <line x1={292} y1={y} x2={308} y2={y} stroke={INK} strokeWidth="1.2" opacity={0.7} />
              <circle cx={300} cy={y} r={3.5} fill="rgba(255,255,255,0.9)" />
            </g>
          ))}
        </g>
      </CloserSceneShell>
    </svg>
  );
}

export function RestoreScene() {
  return (
    <svg viewBox={VB} className="esi-cl-scene h-full w-full" aria-hidden>
      <CloserSceneShell pill="RESTORED · v03" timelineIndex={2} timelineMoving>
        <CadViewport {...VIEW} file="project.cad">
          <g className="esi-cl-restore-out">
            <FeatureCar cx={CX} cy={CY} scale={1.42} feature="both" angular />
          </g>
          <g className="esi-cl-restore-in">
            <FeatureCar cx={CX} cy={CY} scale={1.42} feature="base" roof="fastback" bright={false} angular />
          </g>
        </CadViewport>
      </CloserSceneShell>
    </svg>
  );
}

export function MachineScene() {
  return (
    <svg viewBox={VB} className="esi-cl-scene h-full w-full" aria-hidden>
      <CloserSceneShell pill="SCRUBBING" timelineIndex={11} timelineScrub>
        <CadViewport {...VIEW} file="project.cad" presence="12 VERSIONS">
          <g className="esi-cl-machine-frame" style={{ animationDelay: "0s" }}>
            <FeatureCar cx={CX} cy={CY} scale={1.12} feature="base" roof="base" bright={false} angular />
          </g>
          <g className="esi-cl-machine-frame" style={{ animationDelay: "1.4s" }}>
            <FeatureCar cx={CX} cy={CY} scale={1.18} feature="base" roof="boxy" bright={false} angular />
          </g>
          <g className="esi-cl-machine-frame" style={{ animationDelay: "2.8s" }}>
            <FeatureCar cx={CX} cy={CY} scale={1.28} feature="door" angular />
          </g>
          <g className="esi-cl-machine-frame" style={{ animationDelay: "4.2s" }}>
            <FeatureCar cx={CX} cy={CY} scale={1.42} feature="both" angular />
            <circle cx={CX + 78} cy={CY - 42} r={3} fill="rgba(255,255,255,0.95)" className="esi-cl-pulse" />
          </g>
        </CadViewport>

        <g className="esi-cl-machine-dial" transform={`translate(${VIEW.x + VIEW.w - 52}, ${CY + 8})`}>
          <circle r={34} fill="none" stroke="rgba(255,255,255,0.38)" />
          <circle r={27} fill="none" stroke="rgba(255,255,255,0.14)" />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
            return (
              <line
                key={i}
                x1={Math.cos(a) * 29}
                y1={Math.sin(a) * 29}
                x2={Math.cos(a) * 34}
                y2={Math.sin(a) * 34}
                stroke="rgba(255,255,255,0.42)"
                strokeWidth={i % 3 === 0 ? 1.2 : 0.7}
              />
            );
          })}
          <line
            x1={0}
            y1={0}
            x2={0}
            y2={-26}
            stroke="rgba(255,255,255,0.95)"
            strokeWidth="1.3"
            strokeLinecap="round"
            className="esi-cl-machine-hand"
          />
          <circle r={2.5} fill="rgba(255,255,255,0.95)" />
        </g>
      </CloserSceneShell>
    </svg>
  );
}
