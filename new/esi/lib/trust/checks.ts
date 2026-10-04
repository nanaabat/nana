import { defaultTeamCapabilities } from "@/lib/admin/team-access";
import { primaryOooCoreUrl } from "@/lib/config/ooo-hosts";
import { trustTest, TRUST_TESTS, type TrustTestDef } from "@/lib/trust/catalog";

export type TrustCheckStatus = "pass" | "fail" | "unavailable";

export type TrustCheckResult = {
  testKey: string;
  status: TrustCheckStatus;
  summary: string;
  detail: Record<string, unknown>;
};

const SENSITIVE_DEFAULTS = ["company_finance", "people_ops", "manage_team_roster"] as const;

export function runAdminLeastPrivilege(): TrustCheckResult {
  const defaults = defaultTeamCapabilities();
  const leaked = SENSITIVE_DEFAULTS.filter((cap) => defaults.includes(cap));
  return {
    testKey: "admin.least_privilege",
    status: leaked.length === 0 ? "pass" : "fail",
    summary:
      leaked.length === 0
        ? "New team admins do not receive finance, people, or roster-edit access."
        : `Team defaults include sensitive capabilities: ${leaked.join(", ")}.`,
    detail: { defaults, leaked },
  };
}

export function runOooHostSplit(): TrustCheckResult {
  const testUrl = primaryOooCoreUrl("test");
  const mainUrl = primaryOooCoreUrl("main");
  let testHost = "";
  let mainHost = "";
  try {
    testHost = new URL(testUrl).hostname;
    mainHost = new URL(mainUrl).hostname;
  } catch {
    testHost = "";
    mainHost = "";
  }
  const distinct =
    Boolean(testHost) &&
    Boolean(mainHost) &&
    testHost !== mainHost &&
    testHost.includes("ooo-esi-test") &&
    mainHost.includes("ooo-esi-main");
  return {
    testKey: "ooo.host_split",
    status: distinct ? "pass" : "fail",
    summary: distinct
      ? "Test Core and main Core use different hosts."
      : "Test and main Core hosts are not split.",
    detail: { testUrl, mainUrl },
  };
}

export function githubRepoSlug(): string {
  const raw = (
    process.env.ESI_TRUST_GITHUB_REPO ||
    process.env.ESI_DESKTOP_RELEASE_GITHUB_REPO ||
    "nanaabat/nana"
  ).trim();
  if (!/^[\w.-]+\/[\w.-]+$/.test(raw)) return "nanaabat/nana";
  return raw;
}

export function githubToken(): string {
  return (process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "").trim();
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export async function runGithubMainProtection(fetchImpl: FetchLike = fetch): Promise<TrustCheckResult> {
  const repo = githubRepoSlug();
  const token = githubToken();
  const testKey = "github.main_protection";
  if (!token) {
    return {
      testKey,
      status: "unavailable",
      summary: "No GitHub token in this environment. Set GITHUB_TOKEN to collect branch protection evidence.",
      detail: { repo, branch: "main" },
    };
  }
  try {
    const res = await fetchImpl(`https://api.github.com/repos/${repo}/branches/main/protection`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "esi-trust",
      },
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 404) {
      return {
        testKey,
        status: "fail",
        summary: "main has no branch protection.",
        detail: { repo, branch: "main" },
      };
    }
    if (!res.ok) {
      return {
        testKey,
        status: "unavailable",
        summary: `GitHub returned ${res.status}. The token may not be allowed to read branch protection.`,
        detail: { repo, branch: "main", httpStatus: res.status },
      };
    }
    const body = (await res.json()) as {
      required_pull_request_reviews?: unknown;
      required_status_checks?: { strict?: boolean } | null;
    };
    const prRequired = body.required_pull_request_reviews != null;
    return {
      testKey,
      status: prRequired ? "pass" : "fail",
      summary: prRequired
        ? "main requires a pull request before merge."
        : "main is protected but does not require a pull request.",
      detail: {
        repo,
        branch: "main",
        prRequired,
        strictStatusChecks: Boolean(body.required_status_checks?.strict),
      },
    };
  } catch {
    return {
      testKey,
      status: "unavailable",
      summary: "GitHub could not be reached from this environment.",
      detail: { repo, branch: "main" },
    };
  }
}

export async function runTrustCheck(testKey: string, fetchImpl?: FetchLike): Promise<TrustCheckResult> {
  if (!trustTest(testKey)) {
    return {
      testKey,
      status: "unavailable",
      summary: "Unknown test.",
      detail: {},
    };
  }
  if (testKey === "admin.least_privilege") return runAdminLeastPrivilege();
  if (testKey === "ooo.host_split") return runOooHostSplit();
  if (testKey === "github.main_protection") return runGithubMainProtection(fetchImpl);
  return {
    testKey,
    status: "unavailable",
    summary: "This test has no runner yet.",
    detail: {},
  };
}

export async function runAutomatedTrustChecks(fetchImpl?: FetchLike): Promise<TrustCheckResult[]> {
  const automated: TrustTestDef[] = TRUST_TESTS.filter((t) => t.kind === "automated");
  const out: TrustCheckResult[] = [];
  for (const test of automated) {
    out.push(await runTrustCheck(test.key, fetchImpl));
  }
  return out;
}
