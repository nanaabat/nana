import { afterEach, describe, expect, it, vi } from "vitest";

describe("issue form tokens", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("returns null without ESI_ISSUE_FORM_SECRET or ESI_CRON_SECRET", async () => {
    vi.stubEnv("ESI_ISSUE_FORM_SECRET", "");
    vi.stubEnv("ESI_CRON_SECRET", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role-should-not-be-used");
    const { createIssueFormToken, verifyIssueFormToken } = await import(
      "@/lib/issues/form-token"
    );
    expect(createIssueFormToken({ email: "a@b.com" })).toBeNull();
    expect(verifyIssueFormToken("anything.sig")).toBeNull();
  });

  it("round-trips a valid token and rejects tampering", async () => {
    vi.stubEnv("ESI_ISSUE_FORM_SECRET", "unit-test-form-secret");
    const { createIssueFormToken, verifyIssueFormToken } = await import(
      "@/lib/issues/form-token"
    );
    const token = createIssueFormToken({
      email: "Tester@Example.com",
      betaRequestId: "req-1",
      day: "2026-07-12",
    });
    expect(token).toBeTruthy();
    const payload = verifyIssueFormToken(token!);
    expect(payload).toEqual({
      email: "tester@example.com",
      betaRequestId: "req-1",
      day: "2026-07-12",
      exp: expect.any(Number),
    });

    const [b64, sig] = token!.split(".");
    expect(verifyIssueFormToken(`${b64}.deadbeef`)).toBeNull();
    expect(verifyIssueFormToken(`${b64}.${sig}x`)).toBeNull();
  });

  it("rejects expired tokens", async () => {
    vi.stubEnv("ESI_ISSUE_FORM_SECRET", "unit-test-form-secret");
    const { createIssueFormToken, verifyIssueFormToken } = await import(
      "@/lib/issues/form-token"
    );
    const token = createIssueFormToken({
      email: "a@b.com",
      ttlSec: -10,
    });
    expect(token).toBeTruthy();
    expect(verifyIssueFormToken(token!)).toBeNull();
  });
});

describe("issue care write rate limit", () => {
  afterEach(() => {
    vi.resetModules();
  });

  it("blocks after IP max per minute", async () => {
    const { assertIssueCareWriteRateLimit } = await import("@/lib/issues/rate-limit");
    const req = new Request("https://tryesi.com/api/issues", {
      headers: { "x-forwarded-for": "203.0.113.50" },
    });
    const key = `rl-test-${Date.now()}`;
    for (let i = 0; i < 5; i++) {
      expect(
        assertIssueCareWriteRateLimit({
          request: req,
          kind: key,
          ipMaxPerMinute: 5,
        }),
      ).toBe(true);
    }
    expect(
      assertIssueCareWriteRateLimit({
        request: req,
        kind: key,
        ipMaxPerMinute: 5,
      }),
    ).toBe(false);
  });

  it("blocks email independently of IP when emailOnly", async () => {
    const { assertIssueCareWriteRateLimit } = await import("@/lib/issues/rate-limit");
    const req = new Request("https://tryesi.com/api/issues", {
      headers: { "x-forwarded-for": "198.51.100.9" },
    });
    const kind = `email-rl-${Date.now()}`;
    for (let i = 0; i < 3; i++) {
      expect(
        assertIssueCareWriteRateLimit({
          request: req,
          kind,
          email: "spam@example.com",
          emailOnly: true,
          emailMaxPerMinute: 3,
        }),
      ).toBe(true);
    }
    expect(
      assertIssueCareWriteRateLimit({
        request: req,
        kind,
        email: "spam@example.com",
        emailOnly: true,
        emailMaxPerMinute: 3,
      }),
    ).toBe(false);
  });
});

describe("issuePromptsEnabled host gate", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("is false on preview even when enabled flag is set", async () => {
    vi.stubEnv("ESI_ISSUE_PROMPTS_ENABLED", "1");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://tryesi.com");
    const { issuePromptsEnabled } = await import("@/lib/issues/form-token");
    expect(issuePromptsEnabled()).toBe(false);
  });

  it("is true on production when enabled", async () => {
    vi.stubEnv("ESI_ISSUE_PROMPTS_ENABLED", "1");
    vi.stubEnv("VERCEL_ENV", "production");
    const { issuePromptsEnabled } = await import("@/lib/issues/form-token");
    expect(issuePromptsEnabled()).toBe(true);
  });

  it("is false on a Cloudflare preview Worker even when enabled", async () => {
    vi.stubEnv("ESI_ISSUE_PROMPTS_ENABLED", "1");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("WORKER_ENV", "preview");
    vi.stubEnv("NODE_ENV", "production");
    const { issuePromptsEnabled } = await import("@/lib/issues/form-token");
    expect(issuePromptsEnabled()).toBe(false);
  });

  it("is true on a Cloudflare production Worker when enabled", async () => {
    vi.stubEnv("ESI_ISSUE_PROMPTS_ENABLED", "1");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("WORKER_ENV", "production");
    vi.stubEnv("NODE_ENV", "production");
    const { issuePromptsEnabled } = await import("@/lib/issues/form-token");
    expect(issuePromptsEnabled()).toBe(true);
  });
});

describe("admin capability sanitization", () => {
  it("team defaults include issue_care; sensitive caps and manage_team_roster stay OG/explicit", async () => {
    const { accessProfileForSource, TEAM_GRANTABLE_CAPABILITIES } = await import(
      "@/lib/admin/team-access"
    );
    const team = accessProfileForSource("db");
    const og = accessProfileForSource("env");
    // Least privilege: issue_care is default; people_ops / beta_testers need explicit OG grant.
    expect(team.capabilities).toContain("issue_care");
    expect(team.capabilities).not.toContain("people_ops");
    expect(team.capabilities).not.toContain("beta_testers");
    expect(team.capabilities).not.toContain("manage_team_roster");
    expect(TEAM_GRANTABLE_CAPABILITIES).toContain("people_ops");
    expect(TEAM_GRANTABLE_CAPABILITIES).toContain("beta_testers");
    expect(og.capabilities).toContain("people_ops");
    expect(og.capabilities).toContain("beta_testers");
    expect(og.capabilities).toContain("manage_team_roster");
    expect(og.capabilities).toContain("issue_care");
  });
});
