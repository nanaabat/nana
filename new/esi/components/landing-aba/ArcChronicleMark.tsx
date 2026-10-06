import {
  GAME_WORLD_MEDIA,
  GAME_WORLD_MEDIA_LIGHT,
  type GameWorldMediaSet,
} from "@/lib/product/game-world-media";

/**
 * Rewind arc act markers. Every act is a checkpoint on ONE Chronicle: the same
 * Sky Harbor shot the Neo time machine scrubs, so the page reads as one project
 * scrubbed back and forth. Final v80, rewind to CAD v28, fork to snow v81,
 * seal v80, commit opens v82.
 */
export type ChronicleAct = "final" | "rewind" | "branch" | "seal" | "commit";

type NodeId = "v12" | "v28" | "v40" | "v62" | "v80" | "v81" | "v82";

const [BOARD, CAD, SCENE, IMPROVED, FINAL] = GAME_WORLD_MEDIA.progression;
const SNOW = GAME_WORLD_MEDIA.finals[1];
const NEXT_LABEL = "v82";

/** Spindle positions as percent of the strip. Main line, snow fork above v80, open slot last. */
const NODES: readonly { id: NodeId; label: string; x: number; fork?: boolean }[] = [
  { id: "v12", label: BOARD.label, x: 0 },
  { id: "v28", label: CAD.label, x: 20 },
  { id: "v40", label: SCENE.label, x: 40 },
  { id: "v62", label: IMPROVED.label, x: 60 },
  { id: "v80", label: FINAL.label, x: 80 },
  { id: "v81", label: SNOW.label, x: 90, fork: true },
  { id: "v82", label: NEXT_LABEL, x: 100 },
];

const ACT: Record<ChronicleAct, { head: NodeId; chip: string }> = {
  final: { head: "v80", chip: `${FINAL.label} · ${FINAL.stage}` },
  rewind: { head: "v28", chip: `${CAD.label} · ${CAD.stage}` },
  branch: { head: "v81", chip: `${FINAL.label} / ${SNOW.label} · Fork` },
  seal: { head: "v80", chip: `${FINAL.label} · Sealed` },
  commit: { head: "v82", chip: `${NEXT_LABEL} · Open` },
};

const TRACK_Y = 62;
const FORK_Y = 14;

function nodeState(act: ChronicleAct, id: NodeId): string {
  const { head } = ACT[act];
  if (id === head) {
    if (act === "seal") return "is-head is-sealed";
    return id === "v82" ? "is-head is-ghost" : "is-head";
  }
  if (id === "v82") return "is-ghost";
  if (id === "v81") return "";
  if (act === "rewind") return id === "v12" ? "is-past" : id === "v80" ? "is-from" : "";
  return "is-past";
}

function Spindle({ act }: { act: ChronicleAct }) {
  const played = act === "rewind" ? 20 : 80;
  return (
    <div className={`esi-arc-chron__spindle is-${act}`} aria-hidden>
      <svg
        className="esi-arc-chron__lines"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        focusable="false"
      >
        <line className="esi-arc-chron__track" x1="0" y1={TRACK_Y} x2="80" y2={TRACK_Y} />
        <line className="esi-arc-chron__open" x1="80" y1={TRACK_Y} x2="100" y2={TRACK_Y} />
        <line className="esi-arc-chron__fork" x1="80" y1={TRACK_Y} x2="90" y2={FORK_Y} />
        <line className="esi-arc-chron__played" x1="0" y1={TRACK_Y} x2={played} y2={TRACK_Y} />
        {act === "rewind" ? (
          <line className="esi-arc-chron__scrub" x1="20" y1={TRACK_Y} x2="80" y2={TRACK_Y} />
        ) : null}
        {act === "branch" ? (
          <line className="esi-arc-chron__fork is-lit" x1="80" y1={TRACK_Y} x2="90" y2={FORK_Y} />
        ) : null}
        {act === "commit" ? (
          <line className="esi-arc-chron__open is-lit" x1="80" y1={TRACK_Y} x2="100" y2={TRACK_Y} />
        ) : null}
      </svg>
      {NODES.map((n) => (
        <span
          key={n.id}
          className={`esi-arc-chron__node ${nodeState(act, n.id)}${n.fork ? " is-fork" : ""}`}
          style={{ left: `${n.x}%`, top: `${n.fork ? FORK_Y : TRACK_Y}%` }}
        >
          <span className="esi-arc-chron__pip" />
          <span className="esi-arc-chron__tick">{n.label}</span>
        </span>
      ))}
    </div>
  );
}

function Shot({ src, className = "" }: { src: string; className?: string }) {
  return (
    <img
      className={`esi-arc-chron__img ${className}`}
      src={src}
      alt=""
      draggable={false}
      loading="lazy"
      decoding="async"
    />
  );
}

function Hud({ ver, stage }: { ver: string; stage: string }) {
  return (
    <span className="esi-arc-chron__hud">
      <span className="esi-arc-chron__pill is-ver">{ver}</span>
      <span className="esi-arc-chron__pill">{stage}</span>
    </span>
  );
}

/** One theme's view of the shot. Both sets render; CSS shows the one matching html[data-esi-theme]. */
function Frame({ act, media, set }: { act: ChronicleAct; media: GameWorldMediaSet; set: "light" | "dark" }) {
  const [warm, snow] = media.finals;
  const cad = media.progression[1];
  const cls = `esi-arc-chron__frame esi-arc-chron__frame--${act} esi-arc-chron__set--${set}`;

  if (act === "rewind") {
    return (
      <div className={cls}>
        <Shot src={cad.src} />
        <span className="esi-arc-chron__scrub-reveal">
          <Shot src={warm.src} />
        </span>
        <span className="esi-arc-chron__scrub-handle" />
        <Hud ver={cad.label} stage={cad.stage} />
        <span className="esi-arc-chron__pill esi-arc-chron__corner">from {warm.label}</span>
      </div>
    );
  }

  if (act === "branch") {
    return (
      <div className={cls}>
        <span className="esi-arc-chron__pane">
          <Shot src={warm.src} />
          <Hud ver={warm.label} stage={warm.stage} />
        </span>
        <span className="esi-arc-chron__pane">
          <Shot src={snow.src} />
          <Hud ver={snow.label} stage={snow.stage} />
        </span>
      </div>
    );
  }

  if (act === "commit") {
    return (
      <div className={cls}>
        <span className="esi-arc-chron__pane">
          <Shot src={warm.src} />
          <Hud ver={warm.label} stage="Sealed" />
        </span>
        <span className="esi-arc-chron__ghost">
          <span className="esi-arc-chron__ghost-ver">{NEXT_LABEL}</span>
          <span className="esi-arc-chron__ghost-line">Next</span>
        </span>
      </div>
    );
  }

  return (
    <div className={cls}>
      <Shot src={warm.src} />
      <Hud ver={warm.label} stage={act === "seal" ? warm.stage : FINAL.stage} />
      {act === "seal" ? (
        <span className="esi-arc-chron__seal">
          <span className="esi-arc-chron__seal-word">Sealed</span>
          <span className="esi-arc-chron__seal-ver">{warm.label}</span>
        </span>
      ) : null}
    </div>
  );
}

export function ArcChronicleMark({
  index,
  mark,
  line,
  act,
}: {
  index: number;
  mark: string;
  line: string;
  act: ChronicleAct;
}) {
  return (
    <div
      className={`esi-arc-mark esi-arc-mark--chronicle is-${act}`}
      role="separator"
      aria-label={`${mark}. ${line} Chronicle ${ACT[act].chip}.`}
    >
      <div className="esi-arc-mark__rail" aria-hidden>
        <span className="esi-arc-mark__dot" />
      </div>
      <p className="esi-arc-mark__stamp" aria-hidden>
        {String(index).padStart(2, "0")} · {mark}
        <span className="esi-arc-chron__chip">{ACT[act].chip}</span>
      </p>
      <p className="esi-arc-mark__line" aria-hidden>
        {line}
      </p>
      <div className="esi-arc-chron" aria-hidden>
        <Frame act={act} media={GAME_WORLD_MEDIA_LIGHT} set="light" />
        <Frame act={act} media={GAME_WORLD_MEDIA} set="dark" />
        <Spindle act={act} />
      </div>
    </div>
  );
}
