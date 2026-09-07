import { describe, expect, it } from "vitest";
import { emptyVaultFollowCounts } from "@/lib/db/vault-follows";
import { emptySocialCounts } from "@/lib/db/social-edges";

describe("follow graph split", () => {
  it("keeps II.I person counts separate from vault follow counts", () => {
    const ii1 = emptySocialCounts();
    const vault = emptyVaultFollowCounts();
    expect(ii1).toEqual({
      friends: 0,
      haters: 0,
      lovers: 0,
      followers: 0,
      following: 0,
    });
    expect(vault).toEqual({ followers: 0, following: 0 });
    expect("friends" in ii1).toBe(true);
    expect("friends" in vault).toBe(false);
  });
});
