import { describe, expect, it } from "vitest";
import { chooseStudioAccount, pickHeavierVaultOwner, studioUserFromPermit } from "@/lib/db/link-account";

describe("chooseStudioAccount", () => {
  it("prefers the identity that already owns Time Machine vaults", () => {
    expect(
      chooseStudioAccount({
        ticketUserId: "nana",
        leaseUserId: "lease",
        ticketProjectCount: 22,
        leaseProjectCount: 1,
      }),
    ).toEqual({ accountUserId: "nana", adoptFromUserId: "lease" });

    expect(
      chooseStudioAccount({
        ticketUserId: "lease",
        leaseUserId: "nana",
        ticketProjectCount: 1,
        leaseProjectCount: 22,
      }),
    ).toEqual({ accountUserId: "nana", adoptFromUserId: "lease" });
  });

  it("does not adopt when the two identities own the same number of vaults", () => {
    expect(
      chooseStudioAccount({
        ticketUserId: "a",
        leaseUserId: "b",
        ticketProjectCount: 4,
        leaseProjectCount: 4,
      }),
    ).toEqual({ accountUserId: "a", adoptFromUserId: null });
  });

  it("routes lease-only links onto the heaviest vault owner on the device", () => {
    const counts = new Map([
      ["lease", 3],
      ["browser", 26],
    ]);
    expect(
      pickHeavierVaultOwner({
        presentedUserId: "lease",
        candidateUserIds: ["lease", "browser"],
        countsByUserId: counts,
      }),
    ).toBe("browser");
    expect(
      pickHeavierVaultOwner({
        presentedUserId: "browser",
        candidateUserIds: ["lease", "browser"],
        countsByUserId: counts,
      }),
    ).toBe("browser");
  });

  it("uses the only presented identity", () => {
    expect(
      chooseStudioAccount({
        ticketUserId: null,
        leaseUserId: "lease",
        ticketProjectCount: 0,
        leaseProjectCount: 0,
      }),
    ).toEqual({ accountUserId: "lease", adoptFromUserId: null });
  });
});

describe("studioUserFromPermit", () => {
  it("keeps the device permit even when the GoTrue ticket owns more vaults", () => {
    expect(
      studioUserFromPermit({
        ticketUserId: "stale-ticket",
        leaseUserId: "permit",
      }),
    ).toEqual({ accountUserId: "permit", adoptFromUserId: "stale-ticket" });
  });

  it("uses the ticket only before a permit exists", () => {
    expect(
      studioUserFromPermit({
        ticketUserId: "first-signin",
        leaseUserId: null,
      }),
    ).toEqual({ accountUserId: "first-signin", adoptFromUserId: null });
  });

  it("does not adopt when the ticket and the permit are the same user", () => {
    expect(
      studioUserFromPermit({
        ticketUserId: "permit",
        leaseUserId: "permit",
      }),
    ).toEqual({ accountUserId: "permit", adoptFromUserId: null });
  });
});
