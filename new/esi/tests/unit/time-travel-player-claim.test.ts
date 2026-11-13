import { describe, expect, it } from "vitest";
import { playerClaimPlan } from "@/lib/time-machine-game/player-claim";

const userId = "11111111-1111-4111-8111-111111111111";
const otherId = "22222222-2222-4222-8222-222222222222";

describe("Time Travel player claim", () => {
  it("inserts when the email and username are new", () => {
    expect(
      playerClaimPlan({
        email: "ada@studio.com",
        username: "ada",
        userId,
        byEmail: null,
        byUsername: null,
      }),
    ).toBe("insert");
  });

  it("refuses a username another email already has", () => {
    expect(
      playerClaimPlan({
        email: "ada@studio.com",
        username: "ada",
        userId,
        byEmail: null,
        byUsername: { email: "bea@studio.com" },
      }),
    ).toBe("username");
  });

  it("links the same username to this ESI user", () => {
    expect(
      playerClaimPlan({
        email: "ada@studio.com",
        username: "ada",
        userId,
        byEmail: { username: "ada", userId: null },
        byUsername: { email: "ada@studio.com" },
      }),
    ).toBe("link");
  });

  it("renames an unclaimed player to the username they just chose", () => {
    expect(
      playerClaimPlan({
        email: "ada@studio.com",
        username: "ada",
        userId,
        byEmail: { username: "playada", userId: null },
        byUsername: null,
      }),
    ).toBe("rename");
  });

  it("does not rename a player already attached to an ESI user", () => {
    expect(
      playerClaimPlan({
        email: "ada@studio.com",
        username: "ada",
        userId,
        byEmail: { username: "playada", userId },
        byUsername: null,
      }),
    ).toBe("email");
  });

  it("does not steal a player attached to someone else", () => {
    expect(
      playerClaimPlan({
        email: "ada@studio.com",
        username: "ada",
        userId,
        byEmail: { username: "ada", userId: otherId },
        byUsername: { email: "ada@studio.com" },
      }),
    ).toBe("email");
  });
});
