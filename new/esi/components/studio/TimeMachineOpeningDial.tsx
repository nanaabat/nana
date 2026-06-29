import { TIME_MACHINE_GLYPHS, TimeMachineGlyph } from "@/components/time-machine/TimeMachineGlyphs";
import { TIME_MACHINE_BRAND } from "@/lib/copy/time-machine";

type TimeMachineOpeningDialProps = {
  stamp: string;
  animate?: boolean;
  size?: "md" | "lg";
};

/**
 * Chronicle chronograph — studio opening dial (phases, NOW, vault echoes).
 */
export function TimeMachineOpeningDial({
  stamp,
  animate = true,
  size = "md",
}: TimeMachineOpeningDialProps) {
  const cx = 100;
  const cy = 100;

  const polar = (deg: number, r: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return [cx + Math.cos(rad) * r, cy + Math.sin(rad) * r] as const;
  };

  return (
    <div
      className={`esi-tm-opening-dial esi-tm-opening-dial--${size}`}
      aria-hidden
    >
      <svg viewBox="0 0 200 200" className="esi-tm-opening-dial__svg">
        <g className={animate ? "esi-tm-opening-dial__echoes" : undefined}>
          <circle
            cx={cx - 18}
            cy={cy + 22}
            r={118}
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth={0.6}
            strokeDasharray="2 8"
          />
          <circle
            cx={cx + 10}
            cy={cy - 8}
            r={96}
            fill="none"
            stroke="rgba(255,255,255,0.05)"
            strokeWidth={0.5}
            strokeDasharray="4 10"
          />
        </g>

        <circle cx={cx} cy={cy} r={94} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={0.8} />

        {TIME_MACHINE_BRAND.phases.map((phase, i) => {
          const [x, y] = polar(i * 90, 88);
          return (
            <text
              key={phase}
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={5.5}
              letterSpacing={1.2}
              fill="rgba(255,255,255,0.48)"
            >
              {phase}
            </text>
          );
        })}

        <g className={animate ? "esi-tm-opening-dial__ring--spin" : undefined}>
          <circle cx={cx} cy={cy} r={76} fill="none" stroke="rgba(255,255,255,0.11)" strokeWidth={0.8} />
          {TIME_MACHINE_GLYPHS.map((kind, i) => {
            const [gx, gy] = polar(i * 30, 70);
            const active = i === 0;
            return (
              <g key={kind} transform={`translate(${gx} ${gy}) scale(0.42)`}>
                <circle
                  r={active ? 16 : 12}
                  fill="none"
                  stroke={active ? "rgba(255,255,255,0.75)" : "rgba(255,255,255,0.18)"}
                  strokeWidth={active ? 1 : 0.7}
                />
                <TimeMachineGlyph kind={kind} />
              </g>
            );
          })}
        </g>

        <circle
          cx={cx}
          cy={cy}
          r={54}
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth={0.8}
          strokeDasharray="2 5"
          className={animate ? "esi-tm-opening-dial__ring--rev" : undefined}
        />

        <g className="esi-tm-opening-dial__needle">
          <path
            d={`M ${cx - 3.5} ${cy - 48} L ${cx + 3.5} ${cy - 48} L ${cx} ${cy - 68} Z`}
            fill="rgba(255,255,255,0.88)"
            stroke="rgba(255,255,255,0.95)"
            strokeWidth={0.6}
            strokeLinejoin="round"
          />
        </g>

        <circle cx={cx} cy={cy} r={6} fill="#ffffff" />
        <circle
          cx={cx}
          cy={cy}
          r={12}
          fill="none"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth={0.9}
          className={animate ? "esi-tm-opening-dial__pulse" : undefined}
        />

        <text
          x={cx}
          y={cy + 21}
          textAnchor="middle"
          fontSize={6.5}
          letterSpacing={2}
          fill="rgba(255,255,255,0.82)"
        >
          NOW
        </text>

        <g transform={`translate(${cx} ${cy - 50})`}>
          <rect
            x={-22}
            y={-8}
            width={44}
            height={16}
            rx={2}
            fill="rgba(10,10,12,0.96)"
            stroke="rgba(255,255,255,0.38)"
            strokeWidth={0.7}
          />
          <text
            x={0}
            y={3}
            textAnchor="middle"
            fontSize={7}
            letterSpacing={1.6}
            fill="rgba(255,255,255,0.95)"
          >
            {stamp}
          </text>
        </g>
      </svg>
    </div>
  );
}
