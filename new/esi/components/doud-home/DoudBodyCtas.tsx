import Link from "next/link";

/** Page-body pair. The strings are lowercase on purpose. */
export function DoudBodyCtas() {
  return (
    <div className="doud-ctas">
      <Link href="/waitlist" className="doud-ctas__btn doud-ctas__btn--fill">
        join douds
      </Link>
      <Link href="/meet-doud" className="doud-ctas__btn doud-ctas__btn--line">
        meet doud
      </Link>
    </div>
  );
}
