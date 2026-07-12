import { describe, expect, it } from "vitest";
import {
  ADMIN_CONSOLES,
  consoleVisible,
  getConsole,
  redirectPathForLegacyTab,
} from "@/lib/admin/consoles";

describe("Admin OS consoles registry", () => {
  it("exposes distinct live and shell bodies", () => {
    const ids = ADMIN_CONSOLES.map((c) => c.id);
    expect(ids).toEqual([
      "ops",
      "finance",
      "people",
      "hr",
      "testers",
      "issues",
      "growth",
      "landing",
      "products",
      "access",
    ]);
    expect(getConsole("people").path).toBe("/admin/people");
    expect(getConsole("testers").path).toBe("/admin/testers");
    expect(getConsole("hr").status).toBe("shell");
    expect(getConsole("products").status).toBe("shell");
  });

  it("gates finance and people by capability", () => {
    expect(consoleVisible(getConsole("ops"), [])).toBe(true);
    expect(consoleVisible(getConsole("finance"), ["admin_console"])).toBe(false);
    expect(consoleVisible(getConsole("finance"), ["company_finance"])).toBe(true);
    expect(consoleVisible(getConsole("people"), ["people_ops"])).toBe(true);
    expect(consoleVisible(getConsole("people"), [])).toBe(false);
  });

  it("redirects legacy ?tab= URLs to console routes", () => {
    expect(redirectPathForLegacyTab("people")).toBe("/admin/people");
    expect(redirectPathForLegacyTab("beta_testers")).toBe("/admin/testers");
    expect(redirectPathForLegacyTab("issue_care")).toBe("/admin/issues");
    expect(redirectPathForLegacyTab("beta_program")).toBe("/admin/growth");
    expect(redirectPathForLegacyTab("beta_program", "payouts")).toBe(
      "/admin/growth?panel=payouts",
    );
    expect(redirectPathForLegacyTab("lead_pay")).toBe("/admin/growth?panel=payouts");
    expect(redirectPathForLegacyTab("analytics")).toBe("/admin/landing?section=analytics");
    expect(redirectPathForLegacyTab("changelog")).toBe("/admin/landing?section=changelog");
    expect(redirectPathForLegacyTab("team_news")).toBe("/admin/landing?section=team_news");
    expect(redirectPathForLegacyTab("calendar")).toBe("/admin/ops?section=calendar");
    expect(redirectPathForLegacyTab("team_chat")).toBe("/admin/ops?section=chat");
    expect(redirectPathForLegacyTab("team")).toBe("/admin/access");
    expect(redirectPathForLegacyTab("finance")).toBe("/admin/finance");
    expect(redirectPathForLegacyTab(undefined)).toBeNull();
  });
});
