import { readFileSync } from "node:fs";
import { join as pathJoin } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as doudWaitlistStep } from "@/app/api/auth/doud-waitlist/route";
import { DoudWaitlistStatus } from "@/components/doud-waitlist/DoudWaitlistStatus";
import * as accountLookup from "@/lib/doud-waitlist/account-lookup";
import { gotrueGoogleEnabled } from "@/lib/doud-waitlist/account-lookup";
import * as doudDomain from "@/lib/config/doud-domain-env";
import { ensureDoudWaitlist, readDoudWaitlistStatus } from "@/lib/doud-waitlist/membership";
import {
  doudAppGatePath,
  doudExploreOnboardingRedirect,
  doudRetiredRedirectPath,
  esiRetiredRedirectPath,
  formatDoudNumber,
  isGoogleConsumerEmail,
  waitlistJoinedAt,
} from "@/lib/doud-waitlist/rules";
import { doudBrowserTitle, titleForServingHost } from "@/lib/seo/doud-document-title";

type Row = { data: unknown; error: { code?: string; message?: string } | null };

function chain(result: Row, onInsert?: (row: unknown) => void) {
  const api: object = new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === "then") {
          return (resolve: (value: Row) => unknown, reject?: (reason: unknown) => unknown) =>
            Promise.resolve(result).then(resolve, reject);
        }
        return (...args: unknown[]) => {
          if (prop === "insert" && onInsert) onInsert(args[0]);
          return api;
        };
      },
    },
  );
  return api;
}

describe("doud waitlist rules", () => {
  it("keeps Esi retired paths and lets Doud keep status and explore", () => {
    expect(esiRetiredRedirectPath("/welcome")).toBe("/waitlist");
    expect(esiRetiredRedirectPath("/explore")).toBe("/");
    expect(esiRetiredRedirectPath("/pricing")).toBe("/waitlist");
    expect(esiRetiredRedirectPath("/docs")).toBe("/");
    expect(doudRetiredRedirectPath("/welcome")).toBeNull();
    expect(doudRetiredRedirectPath("/explore")).toBeNull();
    expect(doudRetiredRedirectPath("/pricing")).toBe("/waitlist");
    expect(doudRetiredRedirectPath("/docs")).toBe("/");
    expect(doudRetiredRedirectPath("/workspace")).toBeNull();
  });

  it("gates the app and not the status page", () => {
    expect(doudAppGatePath("/explore")).toBe(true);
    expect(doudAppGatePath("/workspace/today")).toBe(true);
    expect(doudAppGatePath("/account")).toBe(true);
    expect(doudAppGatePath("/welcome")).toBe(false);
    expect(doudAppGatePath("/waitlist")).toBe(false);
  });

  it("lets an approved Doud account open /explore instead of looping to /welcome", () => {
    expect(
      doudExploreOnboardingRedirect({
        doud: true,
        needsOnboarding: true,
        status: "approved",
      }),
    ).toBeNull();
    expect(
      doudExploreOnboardingRedirect({
        doud: true,
        needsOnboarding: true,
        status: "unknown",
      }),
    ).toBeNull();
    expect(
      doudExploreOnboardingRedirect({
        doud: true,
        needsOnboarding: true,
        status: "waitlisted",
      }),
    ).toBe("/welcome");
    expect(
      doudExploreOnboardingRedirect({
        doud: false,
        needsOnboarding: true,
        status: null,
      }),
    ).toBe("/welcome?next=/explore");
    expect(
      doudExploreOnboardingRedirect({
        doud: true,
        needsOnboarding: false,
        status: "approved",
      }),
    ).toBeNull();
  });

  it("uses Doud document titles on Doud and leaves Esi titles alone", () => {
    expect(titleForServingHost("www.wedoudin.com", "II.I · Esi")).toBe("Doud");
    expect(titleForServingHost("esixvv.com", "II.I · Esi")).toBe("II.I · Esi");
    expect(doudBrowserTitle("Line · II.I · Esi")).toBe("Line · Doud");
    expect(doudBrowserTitle("@ada · Ada · Esi")).toBe("@ada · Ada · Doud");
    expect(doudBrowserTitle("@ada on II.I")).toBe("@ada on Doud");
    expect(doudBrowserTitle("Careers · Doud")).toBe("Careers · Doud");
    expect(doudBrowserTitle("Theme preview Esi")).toBe("Theme preview · Doud");
    expect(doudBrowserTitle("Ledger · Esi")).toBe("Ledger · Doud");
    expect(formatDoudNumber(4827)).toBe("Doud No. 4827");
    expect(formatDoudNumber(999)).toBeNull();
    const sql = readFileSync(
      pathJoin(process.cwd(), "supabase/doud-migrations/20261208180000_doud_waitlist_number.sql"),
      "utf8",
    );
    expect(sql).toContain("doud_number");
    expect(sql).toContain("signup_seq");
    expect(sql).toContain("user_id = auth.uid()");
    expect(sql).toContain("revoke select (signup_seq)");
    expect(sql).not.toMatch(/grant select \([^)]*signup_seq/i);
    const membership = readFileSync(pathJoin(process.cwd(), "lib/doud-waitlist/membership.ts"), "utf8");
    expect(membership).not.toContain("signup_seq");
  });

  it("treats gmail and googlemail as Google addresses", () => {
    expect(isGoogleConsumerEmail("Ada@Gmail.com")).toBe(true);
    expect(isGoogleConsumerEmail("ada@googlemail.com")).toBe(true);
    expect(isGoogleConsumerEmail("ada@wedoudin.com")).toBe(false);
  });

  it("keeps the older public-list joined time", () => {
    const now = new Date("2026-12-08T00:00:00.000Z");
    expect(waitlistJoinedAt("2026-01-02T00:00:00.000Z", now)).toBe("2026-01-02T00:00:00.000Z");
    expect(waitlistJoinedAt(null, now)).toBe("2026-12-08T00:00:00.000Z");
    expect(waitlistJoinedAt("not-a-date", now)).toBe("2026-12-08T00:00:00.000Z");
  });
});

describe("doud waitlist membership", () => {
  it("links an existing email and does not insert a second public row", async () => {
    const inserted: unknown[] = [];
    const tables: string[] = [];
    const admin = {
      from(table: string) {
        tables.push(table);
        const doudReads = tables.filter((name) => name === "doud_waitlist").length;
        if (table === "doud_waitlist" && doudReads === 1) return chain({ data: null, error: null });
        if (table === "waitlist_signups" && tables.filter((name) => name === "waitlist_signups").length === 1) {
          return chain({
            data: [{ id: "signup-1", created_at: "2026-01-02T00:00:00.000Z", user_id: null }],
            error: null,
          });
        }
        if (table === "doud_waitlist") {
          return chain(
            {
              data: {
                user_id: "user-1",
                email: "ada@wedoudin.com",
                status: "waitlisted",
                joined_at: "2026-01-02T00:00:00.000Z",
                doud_number: 4827,
                signup_seq: 4,
              },
              error: null,
            },
            (row) => inserted.push(row),
          );
        }
        return chain({ data: null, error: null });
      },
    };

    const row = await ensureDoudWaitlist({ id: "user-1", email: "Ada@wedoudin.com" }, admin as never);
    expect(row?.joinedAt).toBe("2026-01-02T00:00:00.000Z");
    expect(row?.status).toBe("waitlisted");
    expect(row?.doudNumber).toBe(4827);
    expect(row).not.toHaveProperty("signupSeq");
    expect(row).not.toHaveProperty("signup_seq");
    expect(inserted).toEqual([
      {
        user_id: "user-1",
        email: "ada@wedoudin.com",
        status: "waitlisted",
        joined_at: "2026-01-02T00:00:00.000Z",
      },
    ]);
    expect(tables.filter((name) => name === "waitlist_signups")).toHaveLength(2);
  });

  it("fails open when the table cannot be read", async () => {
    const admin = {
      from() {
        return chain({ data: null, error: { message: "connection refused" } });
      },
    };
    expect(await readDoudWaitlistStatus("user-1", admin as never)).toBe("unknown");
  });
});

describe("doud waitlist status page", () => {
  it("shows the list or the door, with the real email and no queue number", () => {
    const waiting = renderToStaticMarkup(
      DoudWaitlistStatus({
        row: {
          userId: "user-1",
          email: "ada@wedoudin.com",
          status: "waitlisted",
          joinedAt: "2026-01-02T00:00:00.000Z",
          doudNumber: 4827,
        },
      }),
    );
    expect(waiting).toContain("You&#x27;re on the list.");
    expect(waiting).toContain("Doud No. 4827");
    expect(waiting).toContain("ada@wedoudin.com");
    expect(waiting).toContain("Joined 2 January 2026");
    expect(waiting).not.toContain("You're #");
    expect(waiting).not.toMatch(/position|rank|spot in|place in line|queue/i);
    expect(waiting).not.toContain('href="/explore"');

    const approved = renderToStaticMarkup(
      DoudWaitlistStatus({
        row: {
          userId: "user-1",
          email: "ada@wedoudin.com",
          status: "approved",
          joinedAt: "2026-01-02T00:00:00.000Z",
          doudNumber: 4827,
        },
      }),
    );
    expect(approved).toContain("You&#x27;re in.");
    expect(approved).toContain("Doud No. 4827");
    expect(approved).not.toMatch(/position|rank|spot in|place in line|queue/i);
    expect(approved).toContain('href="/explore"');
  });

  it("keeps the Join Douds page and turns the Doud form into account sign-up", () => {
    const join = readFileSync(pathJoin(process.cwd(), "components/pricing/WaitlistJoin.tsx"), "utf8");
    const page = readFileSync(pathJoin(process.cwd(), "components/pricing/WaitlistGotYou.tsx"), "utf8");
    expect(page).toContain("DoudGotYouHeadline");
    expect(join).toContain("join douds");
    expect(join).toContain("Join");
    expect(join).toContain("/api/waitlist");
    expect(join).toContain("Invite 3 friends to skip the line.");
    expect(join).toContain("/api/auth/doud-waitlist");
    expect(join).toContain("/api/auth/signup-email");
    expect(join).toContain("Continue with Google");
    expect(join).toContain("Email me a sign-in link");
    expect(join).toContain("googleEnabled");
    const css = readFileSync(pathJoin(process.cwd(), "app/got-you.css"), "utf8");
    const explore = readFileSync(pathJoin(process.cwd(), "app/(ii1)/explore/page.tsx"), "utf8");
    expect(css).toContain("overflow-wrap: anywhere");
    expect(css).toContain("esi-gotyou__screen");
    expect(css).not.toContain("22rem");
    expect(css).not.toContain("#0b0b0c");
    expect(explore).toContain("doudExploreOnboardingRedirect");
  });
});

describe("doud waitlist step", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("is Doud only and reports an existing account without calling Google when the provider is off", async () => {
    vi.spyOn(doudDomain, "isDoudDeployment").mockReturnValue(false);
    const missing = await doudWaitlistStep(
      new Request("https://esixvv.com/api/auth/doud-waitlist", {
        method: "POST",
        body: JSON.stringify({ email: "ada@esixvv.com" }),
      }),
    );
    expect(missing.status).toBe(404);

    vi.spyOn(doudDomain, "isDoudDeployment").mockReturnValue(true);
    const exists = vi.spyOn(accountLookup, "gotrueEmailExists").mockResolvedValue(true);
    const google = vi.spyOn(accountLookup, "gotrueGoogleEnabled").mockResolvedValue(false);
    const found = await doudWaitlistStep(
      new Request("https://www.wedoudin.com/api/auth/doud-waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "ada@gmail.com" }),
      }),
    );
    expect(found.status).toBe(200);
    expect(await found.json()).toEqual({ exists: true, googleEnabled: false });
    expect(exists).toHaveBeenCalledWith("ada@gmail.com");
    expect(google).toHaveBeenCalled();
  });
});

describe("GoTrue Google provider", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("hides the button when settings are missing or Google is off", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://auth.wedoudin.com");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-test");
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("down"); }));
    expect(await gotrueGoogleEnabled()).toBe(false);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ external: { google: false } }), { status: 200 })),
    );
    expect(await gotrueGoogleEnabled()).toBe(false);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ external: { google: true } }), { status: 200 })),
    );
    expect(await gotrueGoogleEnabled()).toBe(true);
  });
});
