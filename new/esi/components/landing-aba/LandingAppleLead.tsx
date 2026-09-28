type Props = {
  strong: string;
  soft?: string;
  className?: string;
};

/** Apple Store-style section lead: bold hook, optional muted continuation. */
export function LandingAppleLead({ strong, soft = "", className = "" }: Props) {
  const continuation = soft.trim();
  return (
    <p className={`esi-landing__apple-lead${className ? ` ${className}` : ""}`}>
      <span className="esi-landing__apple-lead-strong">{strong}</span>
      {continuation ? (
        <>
          {" "}
          <span className="esi-landing__apple-lead-soft">{continuation}</span>
        </>
      ) : null}
    </p>
  );
}
