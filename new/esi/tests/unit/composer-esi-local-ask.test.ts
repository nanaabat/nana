import { describe, expect, test } from "vitest";
import { buildDesktopHelpReply, buildEsiLocalComposerReply } from "@/lib/composer/esi-local-ask";

describe("buildDesktopHelpReply", () => {
  test("includes vault title and compare steps", () => {
    const reply = buildDesktopHelpReply({
      userMessage: "How do I compare two versions on desktop?",
      projectTitle: "Demo vault",
      projectId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      oooVersionLabel: "echo",
    });
    expect(reply).toContain("Demo vault");
    expect(reply).toContain("Map");
    expect(reply).toContain("Inspector");
    expect(reply).toContain("Bundled help");
  });

  test("default topics when no keyword matches", () => {
    const reply = buildDesktopHelpReply({
      userMessage: "xyzabc unknown phrase",
      projectTitle: "P",
      projectId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      oooVersionLabel: "auto",
    });
    expect(reply).toContain("Suggested steps");
    expect(reply).toContain("Time machine");
  });

  test("deprecated alias still works", () => {
    const reply = buildEsiLocalComposerReply({
      userMessage: "sign in",
      projectTitle: "P",
      projectId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      oooVersionLabel: "auto",
      recentCommitLines: [],
    });
    expect(reply).toContain("Sign in");
  });
});
