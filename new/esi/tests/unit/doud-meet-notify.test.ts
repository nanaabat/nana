import { describe, expect, it } from "vitest";
import { ESI_BETA_ZOOM } from "@/lib/beta/esi-zoom";
import { doudDemoInterestEmail } from "@/lib/db/admin-applications";
import { buildDoudMeetIcs, DOUD_MEET_FROM } from "@/lib/email/send-doud-meet-notify";

const booking = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  company: "Analytical Engines",
  location: "London",
  teamSize: "Just me",
  making: "A calculating machine",
  foundUs: "Search",
  notes: null,
  startsAt: "2026-09-28T19:30:00.000Z",
  endsAt: "2026-09-28T20:00:00.000Z",
  bookingId: "b1",
};

describe("Doud DEMO Interest", () => {
  it("records a Meet Doud form as Doud DEMO Interest", () => {
    const row = doudDemoInterestEmail({
      id: "b1",
      name: booking.name,
      email: booking.email,
      company: booking.company,
      location: booking.location,
      team_size: booking.teamSize,
      making: booking.making,
      found_us: booking.foundUs,
      notes: booking.notes,
      starts_at: booking.startsAt,
      created_at: "2026-09-28T18:00:00.000Z",
    });
    expect(row.kind).toBe("doud_demo");
    expect(row.subject).toBe("Doud DEMO Interest · Ada Lovelace");
    expect(row.fromEmail).toBe("ada@example.com");
    expect(row.bodyText).toContain("Analytical Engines");
    expect(row.bodyText).toContain("ada@example.com");
  });

  it("builds a calendar invite from ESI with the meeting link", () => {
    const ics = buildDoudMeetIcs(booking);
    expect(DOUD_MEET_FROM).toBe("ESI <admin@tryesi.com>");
    expect(ics).toContain("ORGANIZER;CN=ESI:mailto:admin@tryesi.com");
    expect(ics).toContain(ESI_BETA_ZOOM.joinUrl);
    expect(ics).toContain("mailto:ada@example.com");
    expect(ics).toContain("SUMMARY:Meet Doud");
  });
});
