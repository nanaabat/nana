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
      "beta",
      "performance",
      "issues",
      "growth",
      "legal",
      "trust",
      "landing",
      "products",
      "rd",
      "ai",
      "doud_campus",
      "access",
      "studio",
    ]);
    expect(getConsole("people").path).toBe("/admin/people");
    expect(getConsole("testers").path).toBe("/admin/testers");
    expect(getConsole("beta").path).toBe("/admin/beta");
    expect(getConsole("beta").blurb.toLowerCase()).toContain("submissions");
    expect(getConsole("performance").path).toBe("/admin/performance");
    expect(getConsole("legal").path).toBe("/admin/legal");
    expect(getConsole("trust").path).toBe("/admin/trust");
    expect(getConsole("trust").capability).toBeNull();
    expect(getConsole("trust").category).toBe("company");
    expect(getConsole("rd").path).toBe("/admin/rd");
    expect(getConsole("ai").path).toBe("/admin/ai");
    expect(getConsole("ai").capability).toBe("app_analytics");
    expect(getConsole("doud_campus").path).toBe("/admin/doud-campus");
    expect(getConsole("doud_campus").capability).toBe("app_analytics");
    expect(getConsole("studio").path).toBe("/admin/studio");
    expect(getConsole("hr").status).toBe("shell");
    expect(getConsole("products").status).toBe("live");
    expect(getConsole("legal").category).toBe("company");
    expect(getConsole("rd").category).toBe("product");
    expect(getConsole("performance").category).toBe("people");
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
    expect(redirectPathForLegacyTab("legal")).toBe("/admin/legal");
    expect(redirectPathForLegacyTab("trust")).toBe("/admin/trust");
    expect(redirectPathForLegacyTab("rd")).toBe("/admin/rd");
    expect(redirectPathForLegacyTab("performance")).toBe("/admin/performance");
    expect(redirectPathForLegacyTab("doud_campus")).toBe("/admin/doud-campus");
    expect(redirectPathForLegacyTab("douds")).toBe("/admin/doud-campus");
    expect(redirectPathForLegacyTab("beta_program", "legal")).toBe("/admin/legal");
    expect(redirectPathForLegacyTab(undefined)).toBeNull();
  });
});
