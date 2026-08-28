import { describe, expect, it } from "vitest";
import {
  isReservedVaultPathSlug,
  memberVaultDeskHref,
  publicVaultDetailsHref,
  vaultSidebarDisplayPath,
} from "@/lib/projects/public-vault-href";
import { isPublicVaultIi1Path } from "@/lib/projects/public-vault-path";
import { projectsToPins } from "@/lib/morpho/ii1-profile-data";
import type { PublicProjectSummary } from "@/lib/portfolio/build-public-feed";

describe("public vault details href", () => {
  it("routes public vaults onto /u/{handle}/{slug}", () => {
    expect(
      publicVaultDetailsHref({
        handle: "@maya",
        vaultId: "vault-1",
        slug: "chinatown",
        visibility: "public",
      })
    ).toBe("/u/maya/chinatown");
  });

  it("routes unlisted vaults onto the same handle/slug path", () => {
    expect(
      publicVaultDetailsHref({
        handle: "maya",
        vaultId: "vault-1",
        slug: "secret-study",
        visibility: "unlisted",
      })
    ).toBe("/u/maya/secret-study");
  });

  it("falls back to legacy /vaults/{id} when slug is missing or reserved", () => {
    expect(
      publicVaultDetailsHref({
        handle: "maya",
        vaultId: "vault-1",
        visibility: "public",
      })
    ).toBe("/u/maya/vaults/vault-1");
    expect(
      publicVaultDetailsHref({
        handle: "maya",
        vaultId: "vault-1",
        slug: "vaults",
        visibility: "public",
      })
    ).toBe("/u/maya/vaults/vault-1");
  });

  it("keeps private vaults on member desk", () => {
    expect(
      publicVaultDetailsHref({
        handle: "maya",
        vaultId: "vault-1",
        slug: "chinatown",
        visibility: "private",
      })
    ).toBe("/projects/vault-1?tab=sheets");
    expect(memberVaultDeskHref("vault-1")).toBe("/projects/vault-1?tab=sheets");
  });

  it("pins public projects to the username/slug vault page", () => {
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
    expect(pins[0]?.href).toBe("/u/maya/chinatown");
  });

  it("marks vaults as a reserved path slug", () => {
    expect(isReservedVaultPathSlug("vaults")).toBe(true);
    expect(isReservedVaultPathSlug("chinatown")).toBe(false);
  });
});

describe("vault sidebar display path", () => {
  it("prefers /u/{handle}/{slug} when slug is set", () => {
    expect(
      vaultSidebarDisplayPath({
        handle: "maya",
        slug: "chinatown",
        title: "Chinatown study",
      })
    ).toBe("/u/maya/chinatown");
  });

  it("shows @handle / title when slug is missing", () => {
    expect(
      vaultSidebarDisplayPath({
        handle: "maya",
        title: "Untitled vault",
      })
    ).toBe("@maya / Untitled vault");
  });

  it("never exposes /projects/{uuid}", () => {
    const path = vaultSidebarDisplayPath({
      handle: "maya",
      slug: "private-vault",
      title: "Private vault",
    });
    expect(path).not.toMatch(/^\/projects\//);
  });
});

describe("public vault II.I path", () => {
  it("detects vault routes under /u", () => {
    expect(isPublicVaultIi1Path("/u/maya/chinatown")).toBe(true);
    expect(isPublicVaultIi1Path("/u/maya/vaults/abc-123")).toBe(true);
    expect(isPublicVaultIi1Path("/u/maya")).toBe(false);
    expect(isPublicVaultIi1Path("/explore/search")).toBe(false);
  });
});
