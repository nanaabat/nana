import type { DoudWaitlistRow } from "@/lib/doud-waitlist/membership";
import { DoudSignOut } from "@/components/doud-waitlist/DoudSignOut";
import { formatDoudNumber } from "@/lib/doud-waitlist/rules";

function joinedLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** Signed-in Doud waitlist. The number is personal, not a place in line. */
export function DoudWaitlistStatus({ row }: { row: DoudWaitlistRow }) {
  const approved = row.status === "approved";
  const joined = joinedLabel(row.joinedAt);
  const doudNumber = formatDoudNumber(row.doudNumber);
  return (
    <section className="doud-status">
      <h1>{approved ? "You're in." : "You're on the list."}</h1>
      {doudNumber ? <p className="doud-status__number">{doudNumber}</p> : null}
      <p className="doud-status__email">{row.email}</p>
      {joined ? <p>Joined {joined}</p> : null}
      {approved ? (
        <a className="esi-gotyou__submit doud-status__go" href="/explore">
          Continue
        </a>
      ) : null}
      <DoudSignOut />
    </section>
  );
}
