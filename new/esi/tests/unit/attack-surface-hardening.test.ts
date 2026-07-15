import { describe, expect, it } from "vitest";
import { validateOutboundWebhookUrl } from "@/lib/security/outbound-webhook-url";
import {
  isStrongEnvComplimentaryCode,
  MIN_ENV_COMPLIMENTARY_CODE_LENGTH,
} from "@/lib/billing/complimentary-codes";
import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import {
  defaultTeamCapabilities,
  TEAM_GRANTABLE_CAPABILITIES,
  accessProfileForSource,
} from "@/lib/admin/team-access";

describe("outbound webhook URL allowlist", () => {
  it("accepts https public hosts", () => {
    const r = validateOutboundWebhookUrl("https://hooks.example.com/esi");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.url).toContain("https://hooks.example.com/");
  });

  it("rejects http, credentials, localhost, and private literals", () => {
    expect(validateOutboundWebhookUrl("http://hooks.example.com/x").ok).toBe(false);
    expect(validateOutboundWebhookUrl("https://user:pass@hooks.example.com/x").ok).toBe(false);
    expect(validateOutboundWebhookUrl("https://localhost/hook").ok).toBe(false);
    expect(validateOutboundWebhookUrl("https://127.0.0.1/hook").ok).toBe(false);
    expect(validateOutboundWebhookUrl("https://10.0.0.5/hook").ok).toBe(false);
    expect(validateOutboundWebhookUrl("https://192.168.1.1/hook").ok).toBe(false);
    expect(validateOutboundWebhookUrl("https://169.254.169.254/latest/meta-data").ok).toBe(false);
    expect(validateOutboundWebhookUrl("https://metadata.google.internal/").ok).toBe(false);
  });
});

describe("env complimentary code strength", () => {
  it("rejects short or unstructured codes", () => {
    expect(MIN_ENV_COMPLIMENTARY_CODE_LENGTH).toBeGreaterThanOrEqual(12);
    expect(isStrongEnvComplimentaryCode("FREE")).toBe(false);
    expect(isStrongEnvComplimentaryCode("COMPLIMENTARY")).toBe(false);
    expect(isStrongEnvComplimentaryCode("ESI-PILOT-TEST")).toBe(true);
    expect(isStrongEnvComplimentaryCode("ESI-FREE-2026")).toBe(true);
  });
});

describe("same-origin CSRF gate", () => {
  it("allows matching Origin and blocks cross-site cookie POSTs", () => {
    const ok = assertSameOrigin(
      new Request("https://tryesi.com/api/billing/portal", {
        method: "POST",
        headers: { origin: "https://tryesi.com" },
      }),
    );
    expect(ok).toBeNull();

    const blocked = assertSameOrigin(
      new Request("https://tryesi.com/api/billing/portal", {
        method: "POST",
        headers: { origin: "https://evil.example" },
      }),
    );
    expect(blocked?.status).toBe(403);
  });

  it("allows Bearer desktop clients without Origin", () => {
    const ok = assertSameOrigin(
      new Request("https://tryesi.com/api/projects/x/settings", {
        method: "PATCH",
        headers: { authorization: "Bearer FAKESECRET_e2f3g4h5i6j7k8l9m0n1" },
      }),
    );
    expect(ok).toBeNull();
  });
});

describe("team admin least privilege defaults", () => {
  it("defaults exclude finance, people_ops, and beta_program", () => {
    const defaults = defaultTeamCapabilities();
    expect(defaults).not.toContain("company_finance");
    expect(defaults).not.toContain("people_ops");
    expect(defaults).not.toContain("beta_program");
    expect(defaults).toContain("admin_console");
    expect(accessProfileForSource("db").capabilities).toEqual(defaults);
    expect(TEAM_GRANTABLE_CAPABILITIES).toContain("company_finance");
    expect(TEAM_GRANTABLE_CAPABILITIES).toContain("beta_program");
  });
});
