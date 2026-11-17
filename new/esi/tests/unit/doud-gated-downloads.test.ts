import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  isEmailAdmin: vi.fn(),
  isBetaEngineerUser: vi.fn(),
  userHoldsTeamSeat: vi.fn(),
  shouldRequirePaidSubscription: vi.fn(),
  insertAnalyticsEventAdmin: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("@/lib/auth/require-admin", () => ({ isEmailAdmin: mocks.isEmailAdmin }));
vi.mock("@/lib/beta/membership", () => ({ isBetaEngineerUser: mocks.isBetaEngineerUser }));
vi.mock("@/lib/db/seat-memory", () => ({ userHoldsTeamSeat: mocks.userHoldsTeamSeat }));
vi.mock("@/lib/billing/require-subscription", () => ({
  shouldRequirePaidSubscription: mocks.shouldRequirePaidSubscription,
}));
vi.mock("@/lib/db/analytics", () => ({ insertAnalyticsEventAdmin: mocks.insertAnalyticsEventAdmin }));

import { GET } from "@/app/api/doud/download/route";
import { resolveDoudDownloadEntitlement } from "@/lib/doud/download-entitlement";
import {
  DOUD_DOWNLOAD_PLATFORMS,
  DOUD_PLATFORM_INFO,
  detectDoudPlatform,
  doudDownloadHref,
  parseDoudDownloadPlatform,
} from "@/lib/doud/download-platforms";
import { readDoudReleaseConfig } from "@/lib/doud/release-assets";
import { doudExperienceRedirectUrl } from "@/lib/config/public-hosts";

const TOKEN = "github_pat_TESTONLY_doud_release_token";
const SIGNED_URL =
  "https://release-assets.githubusercontent.com/github-production-release-asset/1/abc?sp=r&sv=2018&se=2026-11-17T06%3A40%3A00Z&sig=xyz";
const PUBLIC_URL_FRAGMENT = "github.com/nanaabat/doud/releases/download";

const RELEASE_ASSETS = [
  "Doud-0.1.0-linux-amd64.deb",
  "Doud-0.1.0-linux-x86_64.AppImage",
  "Doud-0.1.0-mac-arm64.dmg",
  "Doud-0.1.0-mac-x64.dmg",
  "Doud-0.1.0-windows-x64-setup.exe",
].map((name, i) => ({
  id: 1000 + i,
  name,
  browser_download_url: `https://${PUBLIC_URL_FRAGMENT}/v0.1.0/${name}`,
}));

function stubGitHub(opts: { draft?: boolean } = {}) {
  const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const auth = new Headers(init?.headers).get("authorization");
    if (auth !== `Bearer ${TOKEN}`) return new Response("{}", { status: 401 });
    if (url.endsWith("/releases/latest")) {
      return opts.draft
        ? new Response("{}", { status: 404 })
        : Response.json({ id: 1, tag_name: "v0.1.0", assets: RELEASE_ASSETS });
    }
    if (url.includes("/releases/tags/")) {
      return opts.draft
        ? new Response("{}", { status: 404 })
        : Response.json({ id: 1, tag_name: "v0.1.0", assets: RELEASE_ASSETS });
    }
    if (url.includes("/releases?per_page=")) {
      return Response.json([{ id: 1, tag_name: "v0.1.0", draft: true, assets: RELEASE_ASSETS }]);
    }
    const m = url.match(/\/releases\/assets\/(\d+)$/);
    if (m) {
      expect(new Headers(init?.headers).get("accept")).toBe("application/octet-stream");
      expect(init?.redirect).toBe("manual");
      return new Response(null, { status: 302, headers: { location: `${SIGNED_URL}&asset=${m[1]}` } });
    }
    return new Response("{}", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function req(platform: string | null): Request {
  const q = platform === null ? "" : `?platform=${encodeURIComponent(platform)}`;
  return new Request(`https://wedoudin.com/api/doud/download${q}`);
}

const ADMIN = { id: "u-admin", email: "admin@example.com" };
const PAID = { id: "u-paid", email: "paid@example.com" };
const UNPAID = { id: "u-free", email: "free@example.com" };

function asUser(user: { id: string; email: string } | null) {
  mocks.getCurrentUser.mockResolvedValue(user);
  mocks.isEmailAdmin.mockImplementation(async (e: string) => e === ADMIN.email);
  mocks.isBetaEngineerUser.mockImplementation(async (id: string) => id === PAID.id);
}

describe("Doud download entitlement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.userHoldsTeamSeat.mockResolvedValue(false);
    mocks.shouldRequirePaidSubscription.mockReturnValue(true);
    asUser(null);
  });

  it("signed-out users must sign in", async () => {
    expect(await resolveDoudDownloadEntitlement(null)).toEqual({ status: "signed_out" });
  });

  it("admins skip the paywall", async () => {
    expect(await resolveDoudDownloadEntitlement(ADMIN)).toEqual({ status: "allowed", reason: "admin" });
  });

  it("current paid beta users skip the paywall", async () => {
    expect(await resolveDoudDownloadEntitlement(PAID)).toEqual({ status: "allowed", reason: "paid_beta" });
  });

  it("paid team seats skip the paywall", async () => {
    mocks.userHoldsTeamSeat.mockResolvedValue(true);
    expect(await resolveDoudDownloadEntitlement(UNPAID)).toEqual({ status: "allowed", reason: "team_seat" });
  });

  it("unpaid users hit the paywall", async () => {
    expect(await resolveDoudDownloadEntitlement(UNPAID)).toEqual({ status: "paywall" });
  });

  it("paywall off (ESI_BETA_REQUIRE_SUBSCRIPTION=0) lets any signed-in user in", async () => {
    mocks.shouldRequirePaidSubscription.mockReturnValue(false);
    expect(await resolveDoudDownloadEntitlement(UNPAID)).toEqual({ status: "allowed", reason: "paywall_off" });
    expect(await resolveDoudDownloadEntitlement(null)).toEqual({ status: "signed_out" });
  });

  it("fails closed when entitlement lookups throw", async () => {
    mocks.isEmailAdmin.mockRejectedValue(new Error("db down"));
    mocks.isBetaEngineerUser.mockRejectedValue(new Error("db down"));
    mocks.userHoldsTeamSeat.mockRejectedValue(new Error("db down"));
    expect(await resolveDoudDownloadEntitlement(UNPAID)).toEqual({ status: "paywall" });
  });
});

describe("GET /api/doud/download", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.userHoldsTeamSeat.mockResolvedValue(false);
    mocks.shouldRequirePaidSubscription.mockReturnValue(true);
    mocks.insertAnalyticsEventAdmin.mockResolvedValue("evt");
    vi.stubEnv("DOUD_RELEASE_TOKEN", TOKEN);
    vi.stubEnv("DOUD_RELEASE_REPO", "");
    vi.stubEnv("DOUD_RELEASE_TAG", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("rejects unknown platforms with 400", async () => {
    asUser(ADMIN);
    const res = await GET(req("amiga"));
    expect(res.status).toBe(400);
  });

  it("returns 401 when signed out and never contacts GitHub", async () => {
    asUser(null);
    const fetchMock = stubGitHub();
    const res = await GET(req("mac-arm64"));
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.code).toBe("unauthorized");
    expect(JSON.stringify(body)).toContain("get-doud");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 402 with the paywall for unpaid users and never contacts GitHub", async () => {
    asUser(UNPAID);
    const fetchMock = stubGitHub();
    const res = await GET(req("windows-x64"));
    expect(res.status).toBe(402);
    const text = await res.text();
    expect(text).toContain("payment_required");
    expect(text).toContain("/checkout");
    expect(text).not.toContain("github");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mocks.insertAnalyticsEventAdmin).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: UNPAID.id, event: "doud.download.paywall" }),
    );
  });

  it.each(DOUD_DOWNLOAD_PLATFORMS)("redirects admins to a short-lived signed URL for %s", async (platform) => {
    asUser(ADMIN);
    stubGitHub();
    const res = await GET(req(platform));
    expect(res.status).toBe(302);
    const location = res.headers.get("location") ?? "";
    expect(location.startsWith(SIGNED_URL)).toBe(true);
    const expected = RELEASE_ASSETS.find((a) => DOUD_PLATFORM_INFO[platform].assetPattern.test(a.name));
    expect(location).toContain(`asset=${expected?.id}`);
    expect(location).not.toContain(PUBLIC_URL_FRAGMENT);
    expect(location).not.toContain(TOKEN);
    expect(location).not.toContain("api.github.com");
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(res.headers.get("referrer-policy")).toBe("no-referrer");
  });

  it("redirects paid beta users and logs analytics with the reason", async () => {
    asUser(PAID);
    stubGitHub();
    const res = await GET(req("linux-deb"));
    expect(res.status).toBe(302);
    expect(mocks.insertAnalyticsEventAdmin).toHaveBeenCalledWith({
      user_id: PAID.id,
      event: "doud.download.started",
      props: { platform: "linux-deb", reason: "paid_beta", tag: "v0.1.0" },
    });
  });

  it("finds a draft release by DOUD_RELEASE_TAG via the release list", async () => {
    asUser(ADMIN);
    vi.stubEnv("DOUD_RELEASE_TAG", "v0.1.0");
    stubGitHub({ draft: true });
    const res = await GET(req("mac-x64"));
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("asset=1003");
  });

  it("falls back to v0.1.0 when there is no published latest release", async () => {
    asUser(ADMIN);
    stubGitHub({ draft: true });
    const res = await GET(req("windows"));
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("asset=1004");
  });

  it("returns 503 without leaking anything when the token is not configured", async () => {
    asUser(ADMIN);
    vi.stubEnv("DOUD_RELEASE_TOKEN", "");
    const fetchMock = stubGitHub();
    const res = await GET(req("mac-arm64"));
    expect(res.status).toBe(503);
    const text = await res.text();
    expect(text).not.toContain("github.com");
    expect(text).not.toContain("nanaabat/doud");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 404 (no URLs) when the release lacks that installer", async () => {
    asUser(ADMIN);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ id: 1, tag_name: "v0.1.0", assets: [RELEASE_ASSETS[0]] })),
    );
    const res = await GET(req("mac-arm64"));
    expect(res.status).toBe(404);
    expect(await res.text()).not.toContain("github");
  });
});

describe("Doud download page wiring", () => {
  it("parses platform ids and aliases", () => {
    expect(parseDoudDownloadPlatform("mac-arm64")).toBe("mac-arm64");
    expect(parseDoudDownloadPlatform("windows")).toBe("windows-x64");
    expect(parseDoudDownloadPlatform("deb")).toBe("linux-deb");
    expect(parseDoudDownloadPlatform("../../etc")).toBeNull();
    expect(parseDoudDownloadPlatform(null)).toBeNull();
  });

  it("download links stay on our own API route", () => {
    for (const id of DOUD_DOWNLOAD_PLATFORMS) {
      expect(doudDownloadHref(id)).toBe(`/api/doud/download?platform=${id}`);
    }
  });

  it("detects the visitor's OS to highlight a button", () => {
    const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15";
    expect(detectDoudPlatform(mac)).toBe("mac-arm64");
    expect(detectDoudPlatform(mac, { platform: "macOS", architecture: "x86" })).toBe("mac-x64");
    expect(detectDoudPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("windows-x64");
    expect(detectDoudPlatform("Mozilla/5.0 (X11; Linux x86_64)")).toBe("linux-appimage");
    expect(detectDoudPlatform("Mozilla/5.0 (X11; Ubuntu; Linux x86_64)")).toBe("linux-deb");
    expect(detectDoudPlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)")).toBeNull();
  });

  it("reads release config from env with safe defaults", () => {
    expect(readDoudReleaseConfig({} as NodeJS.ProcessEnv)).toEqual({
      token: null,
      owner: "nanaabat",
      repo: "doud",
      tag: null,
    });
    expect(
      readDoudReleaseConfig({ DOUD_RELEASE_TAG: "latest", DOUD_RELEASE_TOKEN: " t " } as unknown as NodeJS.ProcessEnv),
    ).toMatchObject({ token: "t", tag: null });
    expect(readDoudReleaseConfig({ DOUD_RELEASE_TAG: "v0.2.0" } as unknown as NodeJS.ProcessEnv).tag).toBe("v0.2.0");
  });

  it("the wedoudin.com top doud button opens /get-doud and esixvv.com/get-doud goes to wedoudin.com", () => {
    const header = readFileSync(join(process.cwd(), "components", "landing-aba", "LandingSiteHeader.tsx"), "utf8");
    expect(header).toContain("href={DOUD_GET_DOUD_PATH}");
    expect(header).not.toContain('href="/time-travel/play"');
    expect(doudExperienceRedirectUrl(new URL("https://esixvv.com/get-doud"))?.toString()).toBe(
      "https://wedoudin.com/get-doud",
    );
    expect(doudExperienceRedirectUrl(new URL("https://wedoudin.com/get-doud"))).toBeNull();
  });

  it("the page and client never embed GitHub or token references", () => {
    const page = readFileSync(join(process.cwd(), "app", "get-doud", "page.tsx"), "utf8");
    const client = readFileSync(join(process.cwd(), "components", "doud", "GetDoudDownloads.tsx"), "utf8");
    const platforms = readFileSync(join(process.cwd(), "lib", "doud", "download-platforms.ts"), "utf8");
    for (const src of [page, client, platforms]) {
      expect(src).not.toMatch(/github\.com|DOUD_RELEASE_TOKEN|release-assets/);
    }
    expect(page).toContain("redirectToAuth(DOUD_DOWNLOAD_PAGE_PATH)");
  });
});
