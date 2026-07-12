import { describe, expect, it } from "vitest";
import { toPublicSlotView, toPublicSlots } from "@/lib/scheduling/public-slot-view";
import { buildHostIcsFeed } from "@/lib/beta/host-calendar";
import { buildKickoffIcs } from "@/lib/scheduling/kickoff-ics";
import { toPublicBetaLoungeRoster } from "@/lib/db/beta-lounge-chat";

describe("private data on public surface", () => {
  it("slots expose hostName only", () => {
    const view = toPublicSlotView({
      startsAt: "2026-07-20T15:00:00.000Z",
      endsAt: "2026-07-20T16:00:00.000Z",
      hostEmail: "secret-host@tryesi.com",
      hostName: "Nana",
    });
    expect(view).toEqual({
      startsAt: "2026-07-20T15:00:00.000Z",
      endsAt: "2026-07-20T16:00:00.000Z",
      hostName: "Nana",
    });
    expect(JSON.stringify(view)).not.toMatch(/@/);

    const many = toPublicSlots([
      {
        startsAt: "2026-07-20T15:00:00.000Z",
        endsAt: "2026-07-20T16:00:00.000Z",
        hostEmail: "a@tryesi.com",
      },
    ]);
    expect(many[0]).not.toHaveProperty("hostEmail");
    expect(JSON.stringify(many)).not.toContain("a@tryesi.com");
  });

  it("host ICS organizer is calendar@tryesi.com and omits member emails", () => {
    const ics = buildHostIcsFeed(
      [
        {
          id: "booking-1",
          kind: "intro",
          status: "booked",
          starts_at: "2026-07-20T15:00:00.000Z",
          ends_at: "2026-07-20T16:00:00.000Z",
          member_email: "applicant@example.com",
          prep: {
            checklist: [{ id: "1", label: "secret prep", done: false }],
            host_notes: "private notes",
            member_context: {},
          },
        },
      ],
      "host@tryesi.com",
    );
    expect(ics).toContain("ORGANIZER;CN=Esi:mailto:calendar@tryesi.com");
    expect(ics).not.toContain("applicant@example.com");
    expect(ics).not.toContain("host@tryesi.com");
    expect(ics).not.toContain("private notes");
    expect(ics).not.toContain("secret prep");
  });

  it("kickoff ICS organizer is calendar@tryesi.com", () => {
    const ics = buildKickoffIcs({
      uid: "kick-1",
      name: "Ada",
      email: "ada@example.com",
      startsAt: "2026-07-20T15:00:00.000Z",
      endsAt: "2026-07-20T16:00:00.000Z",
    });
    expect(ics).toContain("ORGANIZER;CN=Esi:mailto:calendar@tryesi.com");
    expect(ics).not.toMatch(/ORGANIZER;CN=Esi:mailto:(?!calendar@tryesi\.com)/);
  });

  it("lounge public roster redacts peer emails", () => {
    const publicRoster = toPublicBetaLoungeRoster({
      team: [{ email: "admin@tryesi.com", name: "Esi team", group: "team" }],
      beta: [{ email: "peer@example.com", name: "Peer", group: "beta" }],
    });
    expect(publicRoster.team[0]?.email).toBe("admin@tryesi.com");
    expect(publicRoster.beta[0]?.email).toBeUndefined();
    expect(publicRoster.beta[0]?.peer_key).toBeTruthy();
    expect(JSON.stringify(publicRoster.beta)).not.toContain("peer@example.com");
  });
});
