import { describe, expect, it } from "vitest";
import {
  memberVaultDeskHref,
  publicVaultDetailsHref,
} from "@/lib/projects/public-vault-href";
import { projectsToPins } from "@/lib/morpho/ii1-profile-data";
import type { PublicProjectSummary } from "@/lib/portfolio/build-public-feed";

describe("public vault details href", () => {
  it("routes public vaults onto /u/{handle}/vaults/{id}", () => {
    expect(
      publicVaultDetailsHref({
        handle: "@maya",
        vaultId: "vault-1",
        visibility: "public",
      })
    ).toBe("/u/maya/vaults/vault-1");
  });

  it("keeps private vaults on member desk", () => {
    expect(
      publicVaultDetailsHref({
        handle: "maya",
        vaultId: "vault-1",
        visibility: "private",
      })
    ).toBe("/projects/vault-1?tab=chronicle");
    expect(memberVaultDeskHref("vault-1")).toBe("/projects/vault-1?tab=chronicle");
  });

  it("pins public projects to the username vault page", () => {
    const projects: PublicProjectSummary[] = [
      {
        id: "vault-1",
        title: "Chinatown",
        slug: "chinatown",
        state_count: 3,
        last_state_at: null,
        visibility: "public",
      },
    ];
    const pins = projectsToPins(projects, null, "maya");
    expect(pins[0]?.href).toBe("/u/maya/vaults/vault-1");
  });
});
