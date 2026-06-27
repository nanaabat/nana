import { landing } from "@/components/landing-aba/landing-content";

export function LandingUiMockup() {
  const timelineNodes = [
    { date: "Apr 05", left: 4, active: false },
    { date: "Apr 12", left: 19, active: false },
    { date: "Apr 19", left: 34, active: false },
    { date: "Apr 26", left: 49, active: true },
    { date: "May 03", left: 64, active: false },
    { date: "May 10", left: 79, active: false },
    { date: "May 17", left: 92, active: false },
  ] as const;
  const projectThumb =
    "before:absolute before:inset-[2px] before:rounded-[4px] before:bg-[radial-gradient(circle_at_52%_54%,rgba(255,255,255,0.34),rgba(255,255,255,0.0)_34%),linear-gradient(180deg,rgba(255,255,255,0.05),rgba(0,0,0,0.26))]";

  return (
    <div className="esi-landing__ui-mockup relative overflow-hidden rounded-2xl border border-[var(--esi-border)] bg-[#0b0e14] p-6 md:p-8">
      <div
        className="pointer-events-none absolute inset-0 z-[1] opacity-[0.05]"
        aria-hidden
        style={{
          backgroundImage:
            "repeating-linear-gradient(0deg, transparent, transparent 3px, rgba(255,255,255,0.55) 4px)",
        }}
      />
      <div className="relative z-[2]">
        <div className="relative mb-6 h-4 text-[11px] text-[var(--esi-text-muted)]">
          {timelineNodes.map((node) => (
            <span
              key={node.date}
              className={`absolute -translate-x-1/2 ${node.active ? "font-semibold text-[var(--esi-text)]" : ""}`}
              style={{ left: `${node.left}%` }}
            >
              {node.date}
            </span>
          ))}
        </div>

        <div className="relative min-h-[220px]">
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 1000 260"
            preserveAspectRatio="none"
            aria-hidden
          >
            <defs>
              <marker
                id="timeline-arrow"
                viewBox="0 0 8 8"
                refX="7"
                refY="4"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path d="M0,0 L8,4 L0,8 z" fill="rgba(255,255,255,0.68)" />
              </marker>
            </defs>
            <line x1="8" y1="92" x2="40" y2="92" stroke="rgba(255,255,255,0.45)" strokeWidth="1.2" markerEnd="url(#timeline-arrow)" />
            <line x1="88" y1="92" x2="188" y2="92" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2" markerEnd="url(#timeline-arrow)" />
            <line x1="238" y1="92" x2="338" y2="92" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2" markerEnd="url(#timeline-arrow)" />
            <line x1="388" y1="92" x2="488" y2="92" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2" markerEnd="url(#timeline-arrow)" />
            <line x1="552" y1="92" x2="638" y2="92" stroke="rgba(255,255,255,0.42)" strokeWidth="1.2" markerEnd="url(#timeline-arrow)" />
            <line x1="688" y1="92" x2="788" y2="92" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2" markerEnd="url(#timeline-arrow)" />
            <line x1="838" y1="92" x2="934" y2="92" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2" markerEnd="url(#timeline-arrow)" />
            <path d="M520 92 C566 96, 568 146, 598 150" fill="none" stroke="rgba(255,255,255,0.56)" strokeWidth="1.4" markerEnd="url(#timeline-arrow)" />
            <path d="M520 92 C566 102, 570 208, 598 214" fill="none" stroke="rgba(255,255,255,0.56)" strokeWidth="1.4" markerEnd="url(#timeline-arrow)" />
            <line x1="644" y1="150" x2="744" y2="150" stroke="rgba(255,255,255,0.45)" strokeWidth="1.2" markerEnd="url(#timeline-arrow)" />
            <line x1="794" y1="150" x2="894" y2="150" stroke="rgba(255,255,255,0.42)" strokeWidth="1.2" markerEnd="url(#timeline-arrow)" />
            <line x1="644" y1="214" x2="744" y2="214" stroke="rgba(255,255,255,0.45)" strokeWidth="1.2" markerEnd="url(#timeline-arrow)" />
          </svg>

          {timelineNodes.map((node) => (
            <div
              key={node.date}
              className={`absolute -translate-x-1/2 rounded border bg-[#121620] ${projectThumb} ${
                node.active
                  ? "top-[68px] h-11 w-[54px] rounded-lg border-2 border-white/80 bg-[#161b26] shadow-[0_0_18px_rgba(255,255,255,0.28)]"
                  : "top-[74px] h-9 w-[46px] border-white/40"
              }`}
              style={{ left: `${node.left}%` }}
            />
          ))}

          <div className={`absolute left-[59%] top-[132px] h-9 w-[46px] rounded border border-white/40 bg-[#121620] ${projectThumb}`} />
          <div className={`absolute left-[74%] top-[132px] h-9 w-[46px] rounded border border-white/40 bg-[#121620] ${projectThumb}`} />
          <div className={`absolute left-[89%] top-[132px] h-9 w-[46px] rounded border border-white/40 bg-[#121620] ${projectThumb}`} />
          <div className={`absolute left-[59%] top-[196px] h-9 w-[46px] rounded border border-white/40 bg-[#121620] ${projectThumb}`} />
          <div className={`absolute left-[74%] top-[196px] h-9 w-[46px] rounded border border-white/40 bg-[#121620] ${projectThumb}`} />

          <div className="absolute left-[49%] top-[130px] w-[180px] rounded-xl border border-[var(--esi-border)] bg-[#1a1d24]/95 p-3">
            <p className="font-mono text-[10px] text-[var(--esi-text-muted)]">Apr 26</p>
            <p className="mt-2 text-sm font-semibold text-[var(--esi-text)]">Version 23</p>
          </div>
        </div>

        <div className="mx-auto mt-4 h-1.5 w-[72%] rounded-full bg-[#2a2f3a]">
          <div className="mx-auto h-full w-16 rounded-full bg-[#7b8394]/75" />
        </div>
      </div>
    </div>
  );
}
