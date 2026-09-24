import { describe, expect, it } from "vitest";
import {
  cadHostDisplayName,
  cadHostFromActor,
  cadHostKind,
  isKnownCadHostTool,
  normalizeCadHostTool,
  resolveEchoSourceTool,
} from "@/lib/ooo/cad-host";

describe("cad-host ToolRef", () => {
  it("normalizes aliases for any CAD host", () => {
    expect(normalizeCadHostTool("Rhino3D")).toBe("rhino");
    expect(normalizeCadHostTool("ai")).toBe("illustrator");
    expect(normalizeCadHostTool("REVIT")).toBe("revit");
    expect(normalizeCadHostTool("solidworks")).toBe("solidworks");
    expect(normalizeCadHostTool("")).toBe("unknown");
  });

  it("classifies 2d vs 3d hosts", () => {
    expect(cadHostKind("rhino")).toBe("3d");
    expect(cadHostKind("illustrator")).toBe("2d");
    expect(cadHostKind("esi")).toBe("platform");
  });

  it("resolves Echo source_tool without inventing rhino", () => {
    expect(
      resolveEchoSourceTool({
        sourceTool: "revit",
        payload: { host_tool: "rhino" },
      }),
    ).toBe("revit");
    expect(
      resolveEchoSourceTool({
        payload: { host_tool: "illustrator" },
      }),
    ).toBe("illustrator");
    expect(resolveEchoSourceTool({})).toBe("unknown");
    expect(isKnownCadHostTool("autocad")).toBe(true);
    expect(isKnownCadHostTool("blender")).toBe(true);
    expect(isKnownCadHostTool("maya")).toBe(true);
    expect(isKnownCadHostTool("andy")).toBe(true);
    expect(normalizeCadHostTool("3ds Max")).toBe("max");
    expect(normalizeCadHostTool("fusion360")).toBe("fusion");
    expect(cadHostKind("andy")).toBe("simulator");
    expect(cadHostKind("isaac")).toBe("simulator");
  });
});

describe("cad-host display from moment actor", () => {
  it("infers the host from actor / command strings without assuming Rhino", () => {
    expect(cadHostFromActor("illustrator-user")).toBe("illustrator");
    expect(cadHostFromActor("Owner (Rhino 8)")).toBe("rhino");
    expect(cadHostFromActor(null, "DoodSeal")).toBe("unknown");
    expect(cadHostFromActor("revit-user", "Wall")).toBe("revit");
  });

  it("maps ToolRefs to display names and falls back to Dood", () => {
    expect(cadHostDisplayName("illustrator")).toBe("Illustrator");
    expect(cadHostDisplayName("rhino")).toBe("Rhino");
    expect(cadHostDisplayName("nope")).toBe("Dood");
  });
});