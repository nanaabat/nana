import { afterEach, describe, expect, it, vi } from "vitest";
import {
  appOriginForSite,
  calendarMailbox,
  isDoudDeployment,
  meetDoudFrom,
  oooCoreUrlForSite,
  productFromAddress,
  productReplyTo,
  sharedAuthCookieDomain,
  stripeWebhookUrl,
  supabaseUrlForHost,
} from "@/lib/config/doud-domain-env";
import { DOUD_VERCEL_PROJECT_ID } from "@/lib/config/doud-vercel-project";
import { skipEsiCron } from "@/lib/cron/skip-esi-cron";
import { createDoudServiceRoleClient } from "@/lib/db/doud-service-role";
import { themeBootstrapForHost } from "@/lib/theme/theme-bootstrap";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("doud domain defaults", () => {
  it("keeps Esi fallbacks when the deployment is not Doud", () => {
    vi.stubEnv("VERCEL_PROJECT_ID", "");
    vi.stubEnv("VERCEL_PROJECT_NAME", "");
    expect(productReplyTo()).toBe("admin@tryesi.com");
    expect(calendarMailbox()).toBe("calendar@tryesi.com");
    expect(meetDoudFrom()).toBe("ESI <admin@tryesi.com>");
    expect(supabaseUrlForHost("esixvv.com")).toBe("https://auth.tryesi.com");
    expect(sharedAuthCookieDomain("ii.tryesi.com")).toBe(".tryesi.com");
  });

  it("uses wedoudin values on the Doud host and ignores tryesi env", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_MARK", "doud");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://auth.tryesi.com");
    vi.stubEnv("ESI_EMAIL_REPLY_TO", "admin@tryesi.com");
    vi.stubEnv("ESI_EMAIL_FROM", "ESI <admin@tryesi.com>");
    vi.stubEnv("DOUD_MEET_FROM", "ESI <admin@tryesi.com>");
    vi.stubEnv("ESI_CALENDAR_EMAIL", "calendar@tryesi.com");
    vi.stubEnv("ESI_OOO_CORE_URL", "https://ooo-esi-main.tryesi.com");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://esixvv.com");
    vi.stubEnv("NEXT_PUBLIC_AUTH_COOKIE_DOMAIN", ".tryesi.com");

    expect(supabaseUrlForHost("www.wedoudin.com")).toBe("https://auth.wedoudin.com");
    expect(productReplyTo()).toBe("hello@wedoudin.com");
    expect(productFromAddress()).toBe("Doud <hello@wedoudin.com>");
    expect(meetDoudFrom()).toBe("Doud <hello@wedoudin.com>");
    expect(calendarMailbox()).toBe("hello@wedoudin.com");
    expect(oooCoreUrlForSite("main")).toBe("https://ooo.wedoudin.com");
    expect(oooCoreUrlForSite("test")).toBe("https://ooo-test.wedoudin.com");
    expect(appOriginForSite()).toBe("https://www.wedoudin.com");
    expect(stripeWebhookUrl()).toBe("https://www.wedoudin.com/api/billing/webhooks/stripe");
    expect(sharedAuthCookieDomain("www.wedoudin.com")).toBe(".wedoudin.com");
  });

  it("treats the doud-main Vercel project as Doud even with copied Esi env", () => {
    vi.stubEnv("VERCEL_PROJECT_ID", DOUD_VERCEL_PROJECT_ID);
    vi.stubEnv("NEXT_PUBLIC_SITE_MARK", "esi");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://esixvv.com");
    vi.stubEnv("ESI_EMAIL_REPLY_TO", "admin@tryesi.com");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://auth.tryesi.com");
    expect(isDoudDeployment()).toBe(true);
    expect(productReplyTo()).toBe("hello@wedoudin.com");
    expect(supabaseUrlForHost("doud-main.vercel.app")).toBe("https://auth.wedoudin.com");
  });

  it("does not run the six Esi crons on doud-main", async () => {
    vi.stubEnv("VERCEL_PROJECT_ID", DOUD_VERCEL_PROJECT_ID);
    const response = skipEsiCron(new Request("https://doud-main.vercel.app/api/cron/issue-prompts"), "issue-prompts");
    expect(response).not.toBeNull();
    const body = (await response!.json()) as { skipped?: boolean; job?: string };
    expect(body.skipped).toBe(true);
    expect(body.job).toBe("issue-prompts");
  });

  it("still runs Esi crons when the project is not doud-main", () => {
    vi.stubEnv("VERCEL_PROJECT_ID", "prj_esi_main");
    expect(skipEsiCron(new Request("https://esixvv.com/api/cron/issue-prompts"), "issue-prompts")).toBeNull();
  });

  it("keeps a real wedoudin env value", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_MARK", "doud");
    vi.stubEnv("ESI_EMAIL_REPLY_TO", "hello@wedoudin.com");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://auth.wedoudin.com");
    expect(productReplyTo()).toBe("hello@wedoudin.com");
    expect(supabaseUrlForHost("wedoudin.com")).toBe("https://auth.wedoudin.com");
  });
});

describe("doud theme bootstrap", () => {
  it("does not ship the Esi host list on wedoudin", () => {
    const script = themeBootstrapForHost("www.wedoudin.com");
    expect(script).toContain("doud-theme");
    expect(script).toContain('cookie("esi-theme")');
    expect(script).not.toMatch(/tryesi|esixvv/i);
    expect(script).not.toContain("ii.tryesi.com");
    expect(themeBootstrapForHost("esixvv.com")).toContain("tryesi.com");
  });
});

describe("doud click database", () => {
  it("ignores the shared Esi supabase env", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://auth.tryesi.com");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "esi-service-role");
    expect(createDoudServiceRoleClient()).toBeNull();
  });

  it("refuses a tryesi URL even when the Doud vars are set", () => {
    vi.stubEnv("DOUD_SUPABASE_URL", "https://auth.tryesi.com");
    vi.stubEnv("DOUD_SUPABASE_SERVICE_ROLE_KEY", "doud-key");
    expect(createDoudServiceRoleClient()).toBeNull();
  });

  it("opens a client from the Doud vars only", () => {
    vi.stubEnv("DOUD_SUPABASE_URL", "https://auth.wedoudin.com");
    vi.stubEnv("DOUD_SUPABASE_SERVICE_ROLE_KEY", "doud-service-role");
    const client = createDoudServiceRoleClient();
    expect(client).not.toBeNull();
  });
});
