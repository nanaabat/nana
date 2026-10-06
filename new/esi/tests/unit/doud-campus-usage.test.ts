import { describe, expect, it } from "vitest";
import {
  geometryBuildRecord,
  geometryIndexFromEvent,
  inferBuildDimension,
  sanitizeAnalyticsProps,
} from "@/lib/doud-campus/geometry-index";
import {
  campusUsageCsv,
  cohortFunnel,
  cohortGaps,
  readDoud,
} from "@/lib/doud-campus/usage-reading";
import {
  buildDoudCampusUsageView,
  identityKeysIn,
  type CampusUsageParts,
} from "@/lib/doud-campus/usage-view";

const MESH = "x".repeat(5000);

function parts(): CampusUsageParts {
  return {
    linked: [
      { userId: "user-b", createdAt: "2026-09-02T00:00:00.000Z" },
      { userId: "user-a", createdAt: "2026-09-01T00:00:00.000Z" },
    ],
    unlinked: 3,
    events: [
      {
        userId: "user-a",
        event: "doud.wake",
        connector: "rhino",
        createdAt: "2026-09-20T12:00:00.000Z",
        command: null,
        path: null,
        hostModel: null,
      },
      {
        userId: "user-a",
        event: "land.completed",
        connector: "rhino",
        createdAt: "2026-09-21T12:00:00.000Z",
        command: null,
        path: null,
        hostModel: "echo",
      },
      {
        userId: "user-a",
        event: "esi.page",
        connector: "esi",
        createdAt: "2026-09-22T12:00:00.000Z",
        command: null,
        path: "/projects/vault-1",
        hostModel: null,
      },
      {
        userId: "user-b",
        event: "mist.link_bind",
        connector: "illustrator",
        createdAt: "2026-09-19T12:00:00.000Z",
        command: null,
        path: null,
        hostModel: "mist",
      },
      {
        userId: "user-b",
        event: "trace.carry",
        connector: "desk",
        createdAt: "2026-09-18T12:00:00.000Z",
        command: null,
        path: null,
        hostModel: "trace",
      },
    ],
    pages: [
      {
        userId: "user-a",
        surface: "vault",
        path: "/projects/vault-1",
        createdAt: "2026-09-22T13:00:00.000Z",
      },
    ],
    moments: [
      {
        userId: "user-a",
        command: "Extrude",
        vaultId: "vault-1",
        recordedAt: "2026-09-21T11:00:00.000Z",
      },
      {
        userId: "user-a",
        command: "Extrude",
        vaultId: "vault-1",
        recordedAt: "2026-09-21T11:05:00.000Z",
      },
      {
        userId: "user-b",
        command: "Move",
        vaultId: "vault-2",
        recordedAt: "2026-09-18T11:00:00.000Z",
      },
    ],
    seals: [{ userId: "user-a", at: "2026-09-21T15:00:00.000Z" }],
    projects: [{ userId: "user-a" }, { userId: "user-a" }],
    gosMoments: [{ userId: "user-a" }],
    ii1Posts: [{ userId: "user-b" }],
    ii1Likes: [{ userId: "user-b" }, { userId: "user-b" }],
    ii1Saves: [],
    ii1Impressions: [{ userId: "user-b" }],
    ii1Signals: [
      { userId: "user-b", signal: "more" },
      { userId: "user-a", signal: "less" },
    ],
    ii1Lines: [{ userId: "user-b" }],
    ii1LineLoves: [],
    meetHours: ["2026-09-10T14:00:00.000Z", "2026-09-11T14:30:00.000Z"],
    geometry: [
      {
        userId: "user-a",
        kind: "echo.seal",
        host: "rhino",
        command: "Extrude",
        hash: "abcdef1234567890abcdef",
        bytes: 1200,
        vaultRef: "vault-1",
        at: "2026-09-21T15:00:00.000Z",
      },
    ],
    cas: [{ userId: "user-a", hash: "abc", bytes: 50, at: "2026-09-21T15:00:00.000Z" }],
  };
}

describe("doud campus usage view", () => {
  it("shows anonymous usage and drops identity keys", () => {
    const view = buildDoudCampusUsageView(parts());
    expect(identityKeysIn(view)).toEqual([]);
    expect(view.linked).toBe(2);
    expect(view.unlinked).toBe(3);
    expect(view.douds.map((row) => row.label).sort()).toEqual(["Doud 1", "Doud 2"]);
    const first = view.douds.find((row) => row.label === "Doud 1");
    expect(first?.chronicle.moments).toBe(2);
    expect(first?.chronicle.seals).toBe(1);
    expect(first?.chronicle.lands).toBe(1);
    expect(first?.vaults.owned).toBe(2);
    expect(first?.vaults.opens).toBe(2);
    expect(first?.topCommands[0]).toEqual({ label: "Extrude", count: 2 });
    expect(view.liked.commands[0]?.label).toBe("Extrude");
    expect(view.liked.hosts.map((row) => row.label)).toContain("rhino");
    expect(view.liked.ii1More).toBe(1);
    expect(view.liked.ii1Less).toBe(1);
    const second = view.douds.find((row) => row.label === "Doud 2");
    expect(second?.ii1.posts).toBe(1);
    expect(second?.ii1.likes).toBe(2);
    expect(second?.mist).toBe(1);
    expect(second?.trace).toBe(1);
    expect(second?.desk).toBe(1);
    expect(view.meet.bookings).toBe(2);
    expect(view.meet.byHour[0]?.label).toBe("14:00 UTC");
    expect(view.geometry.casObjects).toBe(1);
    expect(view.geometry.gosMoments).toBe(1);
    expect(view.geometry.recent[0]?.hash).toBe("abcdef123456");
    expect(view.geometry.recent[0]?.label).toBe("Doud 1");
    expect(JSON.stringify(view)).not.toContain("user-a");
    expect(JSON.stringify(view)).not.toContain("user-b");
  });

  it("indexes geometry hashes and refuses mesh bytes", () => {
    const draft = geometryIndexFromEvent({
      event: "echo.seal",
      connector: "rhino",
      props: {
        command: "Extrude",
        vault_id: "vault-1",
        mesh: MESH,
        geometry: { bytes: MESH },
        geometry_pool_hashes: ["aa11bb22cc33dd44ee55", "not-a-hash"],
        email: "student@school.edu",
      },
    });
    expect(draft?.command).toBe("Extrude");
    expect(draft?.contentHash).toBe("aa11bb22cc33dd44ee55");
    expect(draft?.objectCount).toBe(1);
    expect(draft?.vaultId).toBe("vault-1");
    expect(draft?.dimension).toBe("3d");
    expect(draft?.teamId).toBeNull();
    expect(draft?.enterpriseId).toBeNull();
    const packed = JSON.stringify(draft);
    expect(packed).not.toContain(MESH);
    expect(packed).not.toContain("school.edu");
    expect(geometryIndexFromEvent({ event: "doud.wake", props: { mesh: MESH } })).toBeNull();
  });

  it("infers 2d and 3d, keeps tenant ids, and drops ciphertext", () => {
    expect(inferBuildDimension({ host: "rhino" })).toBe("3d");
    expect(inferBuildDimension({ host: "revit" })).toBe("3d");
    expect(inferBuildDimension({ host: "illustrator" })).toBe("2d");
    expect(inferBuildDimension({ host: "InDesign" })).toBe("2d");
    expect(inferBuildDimension({ host: "photoshop" })).toBe("2d");
    expect(inferBuildDimension({ host: "illustrator", explicit: "3d" })).toBe("3d");
    expect(inferBuildDimension({ host: "illustrator", command: "rhino" })).toBe("2d");
    expect(inferBuildDimension({ host: "desk", command: "Send to revit" })).toBe("3d");
    expect(inferBuildDimension({ host: "desk", command: "Extrude" })).toBeNull();

    const draft = geometryIndexFromEvent({
      event: "record.submitted",
      connector: "illustrator",
      props: {
        command: "e2e:v1:secret-line",
        content_hash: "enc:v1:not-a-hash",
        mesh: MESH,
        record_body: "plaintext line",
        entities: [{ id: 1 }],
        configuration: { hidden: true },
        email: "student@school.edu",
        vault_id: "student@school.edu",
        project_id: "proj-1",
        dimension: "2d",
        team_id: "spoof-team",
        enterprise_id: "spoof-company",
        geometry_pool_hashes: [MESH, "not-a-hash"],
      },
    });
    expect(draft?.dimension).toBe("2d");
    expect(draft?.command).toBeNull();
    expect(draft?.contentHash).toBeNull();
    expect(draft?.vaultId).toBeNull();
    expect(draft?.projectId).toBe("proj-1");
    expect(draft?.teamId).toBeNull();
    expect(draft?.enterpriseId).toBeNull();
    const packed = JSON.stringify(draft);
    expect(packed).not.toContain("e2e:v1:");
    expect(packed).not.toContain("enc:v1:");
    expect(packed).not.toContain(MESH);
    expect(packed).not.toContain("plaintext");
    expect(packed).not.toContain("school.edu");
    expect(packed).not.toContain("spoof-team");
    expect(packed).not.toContain("spoof-company");

    const seated = geometryBuildRecord(draft!, {
      teamId: "team-1",
      enterpriseId: "company-1",
    });
    expect(seated.teamId).toBe("team-1");
    expect(seated.enterpriseId).toBe("company-1");
    expect(seated.dimension).toBe("2d");

    const noSeat = geometryBuildRecord(draft!, { teamId: null, enterpriseId: null });
    expect(noSeat.teamId).toBeNull();
    expect(noSeat.enterpriseId).toBeNull();
    expect(noSeat.kind).toBe("record.submitted");

    const poisoned = geometryBuildRecord(draft!, {
      teamId: "e2e:v1:team",
      enterpriseId: "company-1",
    });
    expect(poisoned.teamId).toBeNull();
    expect(poisoned.enterpriseId).toBe("company-1");

    const stored = sanitizeAnalyticsProps({
      command: "Extrude",
      mesh: MESH,
      geometry: { bytes: MESH },
      record_body: "body",
      pool_bytes: "abcd",
      entities: [1],
      configuration: { a: 1 },
      email: "student@school.edu",
      note: "e2e:v1:hidden",
      content_hash: "not-hex",
      geometry_pool_hashes: ["aa11bb22cc33dd44ee55", MESH],
      byte_size: 40,
      dimension: "2d",
    });
    expect(stored.command).toBe("Extrude");
    expect(stored.byte_size).toBe(40);
    expect(stored.dimension).toBe("2d");
    expect(stored.geometry_pool_hashes).toEqual(["aa11bb22cc33dd44ee55"]);
    expect(stored.mesh).toBeUndefined();
    expect(stored.geometry).toBeUndefined();
    expect(stored.record_body).toBeUndefined();
    expect(stored.entities).toBeUndefined();
    expect(stored.configuration).toBeUndefined();
    expect(stored.email).toBeUndefined();
    expect(stored.note).toBeUndefined();
    expect(stored.content_hash).toBeUndefined();
    expect(JSON.stringify(stored)).not.toContain(MESH);
    expect(JSON.stringify(stored)).not.toContain("e2e:v1:");
  });

  it("reads each account from counts and writes a sheet without identity", () => {
    const view = buildDoudCampusUsageView(parts());
    const first = view.douds.find((row) => row.label === "Doud 1");
    const second = view.douds.find((row) => row.label === "Doud 2");
    expect(first).toBeTruthy();
    expect(second).toBeTruthy();
    const firstReading = readDoud(first!);
    expect(firstReading.gap).toBe("A finished Doud lesson");
    expect(firstReading.why).toContain("Extrude");
    expect(firstReading.why).toContain("Land");
    expect(firstReading.practice.toLowerCase()).toContain("meta");
    const secondReading = readDoud(second!);
    expect(secondReading.gap).toBe("A vault");
    expect(secondReading.why).toContain("Chronicle moment");
    expect(secondReading.practice.toLowerCase()).toContain("amazon");

    const funnel = cohortFunnel(view);
    expect(funnel.map((step) => step.step)).toEqual([
      "Linked",
      "Any use",
      "Vault",
      "Chronicle moment",
      "Seal",
      "Land",
    ]);
    expect(funnel.find((step) => step.step === "Linked")?.count).toBe(2);
    expect(funnel.find((step) => step.step === "Vault")?.share).toBe("1 of 2");
    const gapLabels = cohortGaps(view).map((gap) => gap.gap);
    expect(gapLabels).toContain("Signup with no session");
    expect(gapLabels).toContain("Use without a vault");
    expect(gapLabels).toContain("Moment without a Seal");

    const csv = campusUsageCsv(view);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain("Doud 1");
    expect(csv).toContain("Doud 2");
    expect(csv).toContain("A finished Doud lesson");
    expect(csv).toContain("Cohort step");
    expect(csv).toContain("Chronicle moment");
    expect(csv).not.toContain("user-a");
    expect(csv).not.toContain("user-b");
    expect(csv.toLowerCase()).not.toContain("email");
    expect(identityKeysIn(view)).toEqual([]);
  });
});
