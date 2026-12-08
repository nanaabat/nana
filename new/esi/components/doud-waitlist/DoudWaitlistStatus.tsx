import type { DoudWaitlistRow } from "@/lib/doud-waitlist/membership";
import { DoudSignOut } from "@/components/doud-waitlist/DoudSignOut";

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

/** Signed-in Doud waitlist. No queue number. */
export function DoudWaitlistStatus({ row }: { row: DoudWaitlistRow }) {
  const approved = row.status === "approved";
  const joined = joinedLabel(row.joinedAt);
  return (
    <main className="doud-status">
      <section className="doud-status__card">
        <img className="doud-status__mark" src="/doud-film/poster.png" alt="" />
        <h1>{approved ? "You're in." : "You're on the list."}</h1>
        <p>{row.email}</p>
        {joined ? <p>Joined {joined}</p> : null}
        {approved ? (
          <a className="doud-status__go" href="/explore">
            Continue
          </a>
        ) : null}
        <DoudSignOut />
      </section>
    </main>
  );
}
