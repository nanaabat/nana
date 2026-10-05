import { describe, expect, it } from "vitest";
import {
  geometryCommandSequence,
  rollGeometryIntelligence,
  rollGeometryIntelligenceScopes,
  type GeometryBuildFact,
} from "@/lib/doud-campus/geometry-intelligence";

const MESH = "x".repeat(5000);

function fact(partial: GeometryBuildFact): GeometryBuildFact {
  return partial;
}

describe("geometry intelligence", () => {
  const rows: GeometryBuildFact[] = [
    fact({
      userId: "user-a",
      teamId: null,
      enterpriseId: "company-1",
      dimension: "3d",
      command: "Extrude",
      host: "rhino",
      capturedAt: "2026-10-01T00:00:00.000Z",
    }),
    fact({
      userId: "user-a",
      teamId: null,
      enterpriseId: "company-1",
      dimension: "3d",
      command: "Extrude",
      host: "rhino",
      capturedAt: "2026-10-01T00:01:00.000Z",
    }),
    fact({
      userId: "user-a",
      teamId: null,
      enterpriseId: "company-1",
      dimension: "3d",
      command: "Loft",
      host: "rhino",
      capturedAt: "2026-10-01T00:02:00.000Z",
    }),
    fact({
      userId: "user-b",
      teamId: "team-1",
      enterpriseId: "company-1",
      dimension: "2d",
      command: "Offset",
      host: "illustrator",
      capturedAt: "2026-10-01T00:03:00.000Z",
    }),
    fact({
      userId: "user-c",
      teamId: null,
      enterpriseId: null,
      dimension: "2d",
      command: "Trim",
      host: "illustrator",
      capturedAt: "2026-10-01T00:04:00.000Z",
    }),
    fact({
      userId: "user-c",
      teamId: null,
      enterpriseId: null,
      dimension: "2d",
      command: "Trim",
      host: "illustrator",
      capturedAt: "2026-10-01T00:05:00.000Z",
    }),
  ];

  it("rolls a user and a company from geometry rows", () => {
    const user = rollGeometryIntelligence(rows, "user", "user-a");
    expect(user).toMatchObject({
      scope: "user",
      scopeId: "user-a",
      builds: 3,
      builds2d: 0,
      builds3d: 3,
      buildsUnknown: 0,
      commands: [
        { name: "Extrude", count: 2 },
        { name: "Loft", count: 1 },
      ],
      hosts: [{ name: "rhino", count: 3 }],
      sequence: ["Extrude", "Loft"],
    });

    const company = rollGeometryIntelligence(rows, "company", "company-1");
    expect(company).toMatchObject({
      scope: "company",
      scopeId: "company-1",
      builds: 4,
      builds2d: 1,
      builds3d: 3,
      buildsUnknown: 0,
      commands: [
        { name: "Extrude", count: 2 },
        { name: "Loft", count: 1 },
        { name: "Offset", count: 1 },
      ],
      hosts: [
        { name: "rhino", count: 3 },
        { name: "illustrator", count: 1 },
      ],
    });
    expect(company?.commands[0]).toEqual({ name: "Extrude", count: 2 });
    expect(JSON.stringify(company)).not.toContain("Trim");
    expect(JSON.stringify(user)).not.toContain("@");
    expect(JSON.stringify(user)).not.toContain(MESH);
  });

  it("keeps a user rollup when team and company are null", () => {
    const packed = rollGeometryIntelligenceScopes(rows);
    expect(packed.find((row) => row.scope === "user" && row.scopeId === "user-c")).toMatchObject({
      builds: 2,
      builds2d: 2,
      builds3d: 0,
      commands: [{ name: "Trim", count: 2 }],
    });
    expect(packed.some((row) => row.scope === "team" && row.scopeId === "team-1")).toBe(true);
    expect(packed.some((row) => row.scope === "company" && row.scopeId === "company-1")).toBe(true);
    expect(packed.filter((row) => row.scope === "team")).toHaveLength(1);
    expect(packed.filter((row) => row.scope === "company")).toHaveLength(1);
    expect(rollGeometryIntelligence(rows, "team", "")).toBeNull();
  });

  it("drops ciphertext and email labels and skips a flat sequence", () => {
    const noisy: GeometryBuildFact[] = [
      fact({
        userId: "user-a",
        dimension: "3d",
        command: "e2e:v1:secret-line",
        host: "student@school.edu",
        capturedAt: "2026-10-02T00:00:00.000Z",
      }),
      fact({
        userId: "user-a",
        dimension: null,
        command: "enc:v1:hidden",
        host: "enc:v1:host",
        capturedAt: "2026-10-02T00:00:00.000Z",
      }),
      fact({
        userId: "user-a",
        dimension: "2d",
        command: "Scale",
        host: "illustrator",
        capturedAt: "2026-10-02T00:00:00.000Z",
      }),
    ];
    const user = rollGeometryIntelligence(noisy, "user", "user-a");
    expect(user).toMatchObject({
      builds: 3,
      builds2d: 1,
      builds3d: 1,
      buildsUnknown: 1,
      commands: [{ name: "Scale", count: 1 }],
      hosts: [{ name: "illustrator", count: 1 }],
      sequence: [],
    });
    const packed = JSON.stringify(user);
    expect(packed).not.toContain("e2e:v1:");
    expect(packed).not.toContain("enc:v1:");
    expect(packed).not.toContain("school.edu");
    expect(geometryCommandSequence(noisy)).toEqual([]);
  });

  it("caps the sequence at the last 12 distinct commands", () => {
    const many: GeometryBuildFact[] = [];
    for (let i = 0; i < 15; i++) {
      const name = `C${String(i).padStart(2, "0")}`;
      many.push(
        fact({
          userId: "user-a",
          dimension: "3d",
          command: name,
          host: "rhino",
          capturedAt: new Date(Date.UTC(2026, 9, 1, 0, i, 0)).toISOString(),
        }),
      );
    }
    many.push(
      fact({
        userId: "user-a",
        dimension: "3d",
        command: "C00",
        host: "rhino",
        capturedAt: new Date(Date.UTC(2026, 9, 1, 0, 20, 0)).toISOString(),
      }),
    );
    expect(geometryCommandSequence(many)).toEqual([
      "C04",
      "C05",
      "C06",
      "C07",
      "C08",
      "C09",
      "C10",
      "C11",
      "C12",
      "C13",
      "C14",
      "C00",
    ]);

    const tied: GeometryBuildFact[] = [
      fact({
        userId: "user-a",
        dimension: "3d",
        command: "cmd-a",
        host: "rhino",
        capturedAt: "2026-10-01T00:00:00.000Z",
      }),
      fact({
        userId: "user-a",
        dimension: "3d",
        command: "cmd-b",
        host: "rhino",
        capturedAt: "2026-10-01T00:00:00.000Z",
      }),
    ];
    for (let i = 0; i < 11; i++) {
      tied.push(
        fact({
          userId: "user-a",
          dimension: "3d",
          command: `cmd-${String.fromCharCode(99 + i)}`,
          host: "rhino",
          capturedAt: new Date(Date.UTC(2026, 9, 1, 1, i, 0)).toISOString(),
        }),
      );
    }
    const sequence = geometryCommandSequence(tied);
    expect(sequence).toHaveLength(12);
    expect(sequence[0]).toBe("cmd-b");
    expect(sequence).not.toContain("cmd-a");
  });
});
