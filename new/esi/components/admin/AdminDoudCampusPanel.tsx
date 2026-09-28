import { listRecentDoudMeetBookings } from "@/lib/db/doud-meet-bookings";
import { listDoudCampusSignups } from "@/lib/db/doud-campus-signups";
import { MEET_DOUD_TIME_ZONE } from "@/lib/doud-meet/slots";
import { labelForSlot, planCohorts } from "@/lib/doud-campus/program";
import {
  DOUD_CAMPUS_SCHOOLS,
  DOUD_CAMPUS_TOWNS,
  schoolById,
  townLabel,
  type DoudCampusTownId,
} from "@/lib/doud-campus/schools";

export async function AdminDoudCampusPanel() {
  const rows = await listDoudCampusSignups();
  const meetings = await listRecentDoudMeetBookings();
  const bySchool = new Map<string, { total: number; undergraduate: number; graduate: number }>();
  for (const school of DOUD_CAMPUS_SCHOOLS) {
    bySchool.set(school.id, { total: 0, undergraduate: 0, graduate: 0 });
  }
  for (const row of rows) {
    const bucket = bySchool.get(row.schoolId) ?? { total: 0, undergraduate: 0, graduate: 0 };
    bucket.total += 1;
    if (row.level === "graduate") bucket.graduate += 1;
    else bucket.undergraduate += 1;
    bySchool.set(row.schoolId, bucket);
  }

  const slotKey = (town: string, slot: string) => `${town}|${slot}`;
  const home = new Map<string, number>();
  const open = new Map<string, number>();
  for (const row of rows) {
    const school = schoolById(row.schoolId);
    const town = school?.town ?? "boston";
    const choices = row.timeRanks.length ? row.timeRanks : [`legacy:${row.dayPair}:${row.timeOfDay}`];
    for (const slot of choices) {
      const homeKey = slotKey(town, slot);
      home.set(homeKey, (home.get(homeKey) ?? 0) + 1);
      const openKey = slotKey("all", slot);
      open.set(openKey, (open.get(openKey) ?? 0) + 1);
    }
  }

  const totalCap = DOUD_CAMPUS_SCHOOLS.reduce((sum, school) => sum + school.cap, 0);

  return (
    <section className="esi-doud-campus esi-doud-campus--admin">
      <h2>Doud Campus</h2>
      <p>
        {rows.length} signed up. Soft cap {totalCap}. Caps are not shown to students. Student Beta only,
        .edu required.
      </p>
      {DOUD_CAMPUS_TOWNS.map((town) => {
        const schools = DOUD_CAMPUS_SCHOOLS.filter((school) => school.town === town.id);
        const townCount = schools.reduce((sum, school) => sum + (bySchool.get(school.id)?.total ?? 0), 0);
        const townCap = schools.reduce((sum, school) => sum + school.cap, 0);
        return (
          <div key={town.id}>
            <h3>
              {town.label} ({townCount} / {townCap})
            </h3>
            <table className="esi-doud-campus__table">
              <thead>
                <tr>
                  <th>School</th>
                  <th>Signed up</th>
                  <th>Cap</th>
                  <th>Undergraduate</th>
                  <th>Graduate</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {schools.map((school) => {
                  const count = bySchool.get(school.id) ?? { total: 0, undergraduate: 0, graduate: 0 };
                  const full = count.total >= school.cap;
                  return (
                    <tr key={school.id}>
                      <td>{school.name}</td>
                      <td>{count.total}</td>
                      <td>{school.cap}</td>
                      <td>{count.undergraduate}</td>
                      <td>{count.graduate}</td>
                      <td>{full ? "Full" : "Open"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      })}

      <h3>Home Block pools (same town, any ranked hour, 14 to 20)</h3>
      <CohortList counts={home} />
      <h3>Open Block pools (towns mixed, any ranked hour, 14 to 20)</h3>
      <CohortList counts={open} />

      <h3>Meet Doud</h3>
      {meetings.length ? (
        <ul>
          {meetings.map((meeting) => (
            <li key={meeting.id}>
              {new Date(meeting.startsAt).toLocaleString("en-US", {
                weekday: "short",
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
                timeZone: MEET_DOUD_TIME_ZONE,
              })}
              {" · "}
              {meeting.name} · {meeting.email}
              {meeting.company ? ` · ${meeting.company}` : ""}
            </li>
          ))}
        </ul>
      ) : (
        <p>No Meet Doud times yet.</p>
      )}
    </section>
  );
}

function CohortList({ counts }: { counts: Map<string, number> }) {
  const entries = [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  if (!entries.length) return <p>No signups yet.</p>;
  return (
    <ul>
      {entries.map(([key, count]) => {
        const [town, slot] = key.split("|");
        const plan = planCohorts(count);
        const townName = town === "all" ? "All towns" : townLabel(town as DoudCampusTownId);
        const when = slot.startsWith("legacy:")
          ? slot.replace("legacy:", "").replaceAll(":", ", ")
          : labelForSlot(slot);
        return (
          <li key={key}>
            {townName}, {when}: {count} people, {plan.cohorts} cohorts, {plan.leftover} not yet in a group
          </li>
        );
      })}
    </ul>
  );
}
