/** Chronicle / time-machine dial — shared across awaken + connect beats. */

import { TM_HUB_FILL, TM_INK_SOLID, tmInk } from "@/lib/theme/svg-ink";

type Props = {
  className?: string;
  label?: string;
  sublabel?: string;
};

export function ChronicleDial({ className = "", label = "CHRONICLE", sublabel }: Props) {
  const ticks = Array.from({ length: 60 }, (_, i) => i * 6);
  const majors = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

  return (
    <div className={`esi-ss-dial ${className}`.trim()} aria-hidden>
      <div className="esi-ss-dial__glow" />
      <div className="esi-ss-dial__ring esi-ss-dial__ring--outer" />
      <div className="esi-ss-dial__ring esi-ss-dial__ring--mid" />
      <svg viewBox="0 0 200 200" className="esi-ss-dial__svg">
        <circle cx={100} cy={100} r={88} fill="none" stroke={tmInk(0.08)} strokeWidth={1} />
        <circle cx={100} cy={100} r={72} fill="none" stroke={tmInk(0.22)} strokeWidth={1.2} />
        {ticks.map((deg) => {
          const rad = ((deg - 90) * Math.PI) / 180;
          const major = majors.includes(deg);
          const inner = major ? 58 : 64;
          const outer = 82;
          return (
            <line
              key={deg}
              className={major ? "esi-ss-dial__tick esi-ss-dial__tick--major" : "esi-ss-dial__tick"}
              x1={100 + Math.cos(rad) * inner}
              y1={100 + Math.sin(rad) * inner}
              x2={100 + Math.cos(rad) * outer}
              y2={100 + Math.sin(rad) * outer}
              stroke={major ? tmInk(0.85) : tmInk(0.28)}
              strokeWidth={major ? 1.6 : 0.8}
              strokeLinecap="round"
            />
          );
        })}
        <line className="esi-ss-dial__hand" x1={100} y1={100} x2={100} y2={36} stroke={TM_INK_SOLID} strokeWidth={2} strokeLinecap="round" />
        <line className="esi-ss-dial__hand esi-ss-dial__hand--sec" x1={100} y1={100} x2={100} y2={48} stroke="var(--esi-ss-accent, #86868b)" strokeWidth={1.2} strokeLinecap="round" />
        <circle cx={100} cy={100} r={5} fill={TM_HUB_FILL} />
        <circle cx={100} cy={100} r={2.2} fill="var(--esi-ss-accent, #86868b)" className="esi-ss-dial__hub-accent" />
      </svg>
      {label && <span className="esi-ss-dial__label">{label}</span>}
      {sublabel && <span className="esi-ss-dial__sublabel">{sublabel}</span>}
    </div>
  );
}
