import { describe, expect, it } from "vitest";
import {
  ii1ZipRailEnabled,
  ii1ZipShowPendingChip,
  resolveIi1ZipUiState,
} from "@/lib/ii1/zip-ui-state";

describe("ii1 zip ui state", () => {
  it("hides Zip on fork posts and when viewer has no fork", () => {
    expect(
      resolveIi1ZipUiState({
        projectId: "parent",
        forkParentHandle: "ori",
        viewerForkProjectId: "child",
      }),
    ).toBe("hidden");
    expect(
      resolveIi1ZipUiState({
        projectId: "parent",
        viewerForkProjectId: undefined,
      }),
    ).toBe("hidden");
  });

  it("proposes Zip on parent when viewer forked and no request yet", () => {
    expect(
      resolveIi1ZipUiState({
        projectId: "parent",
        viewerForkProjectId: "child",
      }),
    ).toBe("propose");
    expect(ii1ZipRailEnabled("propose")).toBe(true);
  });

  it("shows pending when an open Zip exists", () => {
    expect(
      resolveIi1ZipUiState({
        projectId: "parent",
        viewerForkProjectId: "child",
        viewerZipStatus: "open",
      }),
    ).toBe("pending");
    expect(ii1ZipShowPendingChip("pending")).toBe(true);
    expect(ii1ZipRailEnabled("pending")).toBe(false);
  });

  it("hides Zip after parent accepts", () => {
    expect(
      resolveIi1ZipUiState({
        projectId: "parent",
        viewerForkProjectId: "child",
        viewerZipStatus: "accepted",
      }),
    ).toBe("hidden");
  });

  it("allows propose again after decline", () => {
    expect(
      resolveIi1ZipUiState({
        projectId: "parent",
        viewerForkProjectId: "child",
        viewerZipStatus: "declined",
      }),
    ).toBe("propose");
  });
});
