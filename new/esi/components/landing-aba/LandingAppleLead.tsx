type Props = {
  strong: string;
  soft: string;
  className?: string;
};

/** Apple Store-style section lead: bold hook + muted continuation. */
export function LandingAppleLead({ strong, soft, className = "" }: Props) {
  return (
    <p className={`esi-landing__apple-lead${className ? ` ${className}` : ""}`}>
      <span className="esi-landing__apple-lead-strong">{strong}</span>{" "}
      <span className="esi-landing__apple-lead-soft">{soft}</span>
    </p>
  );
}
