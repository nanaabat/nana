import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("profile posts phone-home frame", () => {
  it("keeps Posts absolute inside .ii1-app (not fixed to the browser viewport)", () => {
    const css = readFileSync(join(process.cwd(), "app/ii1-feed.css"), "utf8");
    const block = css.match(/\.ii1-profile-posts\s*\{[^}]+\}/);
    expect(block?.[0]).toBeTruthy();
    expect(block![0]).toMatch(/position:\s*absolute/);
    expect(block![0]).not.toMatch(/position:\s*fixed/);
  });

  it("locks the shell and hides phone chrome while Posts is open", () => {
    const css = readFileSync(join(process.cwd(), "app/ii1-feed.css"), "utf8");
    expect(css).toMatch(/\.ii1-app:has\(\.ii1-profile-posts\)\s*\{[^}]*overflow:\s*hidden/);
    expect(css).toMatch(
      /\.ii1-app:has\(\.ii1-profile-posts\)\s+\.ii1-phone-tabs\s*\{[^}]*display:\s*none\s*!important/,
    );
  });
});
