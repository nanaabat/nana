import {
  formatSpendLabel,
  pulseTimePills,
  totalSpendMinutes,
  type PulseTimePill,
} from "@/lib/ii1/pulse-time-spend";

type Props = {
  year: number;
  days?: Array<{ date: string; count?: number; events?: number }>;
  moments?: Array<{ createdAt: string }>;
};

export function Ii1PulseTimePills({ year, days, moments }: Props) {
  const pills: PulseTimePill[] = pulseTimePills({ year, days, moments });
  const total = formatSpendLabel(totalSpendMinutes(pills));
  return (
    <div className="ii1-time-spend" aria-label={`Time spent in ${year}: ${total}`}>
      <p className="ii1-time-spend__head">
        <strong>{total}</strong> on process in {year}
      </p>
      <ul className="ii1-time-spend__pills">
        {pills.map((pill) => (
          <li key={pill.month}>
            <span
              className={`ii1-time-pill ii1-time-pill--${pill.level}${pill.minutes > 0 ? " is-pop" : ""}`}
              title={`${pill.month} ${pill.label}`}
            >
              <span className="ii1-time-pill__month">{pill.month}</span>
              <span className="ii1-time-pill__amt">{pill.label}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
