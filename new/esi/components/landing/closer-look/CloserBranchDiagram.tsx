/** Branch / merge story diagram — fills the stage, not a postage stamp. */

export function CloserBranchDiagram({ mode, tone = "light" }: { mode: "branch" | "merge"; tone?: "light" | "ink" }) {
  const isMerge = mode === "merge";
  const ink = tone === "ink";

  const strokeMain = ink ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)";
  const strokeActive = ink ? "rgba(255,255,255,0.55)" : "rgba(0,0,0,0.36)";
  const strokeMerge = ink ? "rgba(255,255,255,0.62)" : "rgba(0,0,0,0.4)";

  return (
    <div className={`esi-closer-diagram-story${ink ? " esi-closer-diagram-story--ink" : ""}`}>
      <svg viewBox="0 0 880 300" className="esi-closer-apple__diagram" preserveAspectRatio="xMidYMid meet" aria-hidden>
        <line x1="48" y1="150" x2="300" y2="150" stroke={strokeMain} strokeWidth="3" strokeLinecap="round" />
        <line x1="300" y1="150" x2="520" y2="72" stroke={strokeActive} strokeWidth="3.5" strokeLinecap="round" />
        <line
          x1="300"
          y1="150"
          x2="520"
          y2="228"
          className="esi-closer-diagram-story__ghost-path"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray="10 7"
        />
        {isMerge ? (
          <line x1="520" y1="72" x2="780" y2="150" stroke={strokeMerge} strokeWidth="3.5" strokeLinecap="round" />
        ) : null}

        <circle cx="300" cy="150" r="14" className="esi-closer-diagram-story__node esi-closer-diagram-story__node--solid" />
        <circle cx="520" cy="72" r="12" className="esi-closer-diagram-story__node esi-closer-diagram-story__node--solid" />
        <circle
          cx="520"
          cy="228"
          r="12"
          className="esi-closer-diagram-story__node esi-closer-diagram-story__node--ghost"
        />
        {isMerge ? (
          <circle cx="780" cy="150" r="15" className="esi-closer-diagram-story__node esi-closer-diagram-story__node--solid" />
        ) : null}

        <text x="40" y="144" fontSize="15" className="esi-closer-diagram-story__label" fontFamily="ui-monospace, monospace">
          main
        </text>
        <text x="500" y="58" fontSize="15" className="esi-closer-diagram-story__label esi-closer-diagram-story__label--active" fontFamily="ui-monospace, monospace">
          {isMerge ? "you" : "branch a"}
        </text>
        <text x="500" y="252" fontSize="15" className="esi-closer-diagram-story__label esi-closer-diagram-story__label--ghost" fontFamily="ui-monospace, monospace">
          {isMerge ? "alex" : "branch b"}
        </text>
        {isMerge ? (
          <text x="748" y="144" fontSize="15" className="esi-closer-diagram-story__label esi-closer-diagram-story__label--active" fontFamily="ui-monospace, monospace">
            merged
          </text>
        ) : null}
      </svg>

      <div className="esi-closer-diagram-story__rail" aria-hidden>
        <span>v01</span>
        <div className="esi-closer-diagram-story__track">
          <span className="esi-closer-diagram-story__fill" style={{ width: isMerge ? "78%" : "52%" }} />
          <span className="esi-closer-diagram-story__fork esi-closer-diagram-story__fork--a" />
          <span className="esi-closer-diagram-story__fork esi-closer-diagram-story__fork--b" />
          {isMerge ? <span className="esi-closer-diagram-story__merge-dot" /> : null}
        </div>
        <span>v12</span>
      </div>
    </div>
  );
}
