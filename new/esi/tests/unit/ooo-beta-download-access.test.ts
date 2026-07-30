import { describe, expect, test } from "vitest";
import { isOooBetaDownloadAllowed } from "@/lib/billing/require-ooo-beta-access";

describe("isOooBetaDownloadAllowed", () => {
  test("allows when session is ready", () => {
    expect(isOooBetaDownloadAllowed({ ready: true })).toBe(true);
  });

  test("blocks subscription gaps by default", () => {
    expect(
      isOooBetaDownloadAllowed({
        ready: false,
        block_reason: "subscription_missing",
      }),
    ).toBe(false);
  });

  test("blocks missing hosted Core by default", () => {
    expect(
      isOooBetaDownloadAllowed({
        ready: false,
        block_reason: "hosted_core_missing",
      }),
    ).toBe(false);
  });

  test("allows download when only hosted Core is missing", () => {
    expect(
      isOooBetaDownloadAllowed(
        { ready: false, block_reason: "hosted_core_missing" },
        { allowWithoutHostedCore: true },
      ),
    ).toBe(true);
  });

  test("still blocks billing when download opts out of Core", () => {
    expect(
      isOooBetaDownloadAllowed(
        { ready: false, block_reason: "subscription_missing" },
        { allowWithoutHostedCore: true },
      ),
    ).toBe(false);
  });
});
