/** Starter SOC 2 Security program. The catalog is the source of truth. The database stores runs, exceptions, and acknowledgements. */

export const TRUST_POLICY_VERSION = "2026-10-04";

export type TrustTestKind = "automated" | "manual";

export type TrustControl = {
  key: string;
  criteria: string;
  title: string;
  statement: string;
  owner: string;
  cadence: string;
  testKeys: string[];
};

export type TrustTestDef = {
  key: string;
  title: string;
  controlKey: string;
  kind: TrustTestKind;
  source: string;
};

export type TrustPolicy = {
  key: string;
  title: string;
  body: string;
};

export type TrustVendor = {
  key: string;
  name: string;
  role: string;
  dataShared: string;
};

export const TRUST_BOUNDARY = {
  inScope: [
    "tryesi.com and p4x2q8",
    "Production Supabase",
    "OOO Core on ooo-esi-main",
    "Vercel, GitHub, and Stripe",
    "Admin OS",
    "Customer project and CAD data",
  ],
  outOfScope: [
    "esi-test and ooo-esi-test, until a deal pulls them in",
    "Local laptops and one-off dev environments",
  ],
};

export const TRUST_RISKS: { id: string; title: string }[] = [
  { id: "admin-credential", title: "Stolen admin credential" },
  { id: "prod-in-test", title: "Production data copied into test" },
  { id: "unreviewed-main", title: "Unreviewed change on main" },
  { id: "lost-device", title: "Lost laptop or personal access token" },
  { id: "vendor-breach", title: "Breach at a subprocessor" },
];

export const TRUST_CONTROLS: TrustControl[] = [
  {
    key: "control-owners",
    criteria: "CC1.3",
    title: "Control owners are named",
    statement: "Each control in this registry has a role owner and a review cadence.",
    owner: "Security owner",
    cadence: "Quarterly",
    testKeys: [],
  },
  {
    key: "policy-ack",
    criteria: "CC2.2",
    title: "Security policies are acknowledged",
    statement: "People with Admin OS access acknowledge the current policy versions.",
    owner: "Security owner",
    cadence: "Each policy version",
    testKeys: [],
  },
  {
    key: "risk-list",
    criteria: "CC3.2",
    title: "Top risks are written down",
    statement: "The five risks on this page stay visible until an owner replaces them.",
    owner: "Security owner",
    cadence: "Quarterly",
    testKeys: [],
  },
  {
    key: "least-privilege",
    criteria: "CC5.2",
    title: "Admin access stays least privilege",
    statement:
      "New team admins do not receive finance, people ops, or roster-edit access. Those need an explicit grant.",
    owner: "Admin owner",
    cadence: "On each access change",
    testKeys: ["admin.least_privilege"],
  },
  {
    key: "prod-access",
    criteria: "CC6.1",
    title: "Production data access is restricted",
    statement:
      "Privileged reads use the service role. Admin consoles require a capability, not only a signed-in session.",
    owner: "Admin owner",
    cadence: "Quarterly",
    testKeys: [],
  },
  {
    key: "host-split",
    criteria: "CC6.6",
    title: "Test and production stay split",
    statement: "esi-test talks to ooo-esi-test. p4x2q8 and tryesi.com talk to ooo-esi-main.",
    owner: "Release owner",
    cadence: "Continuous",
    testKeys: ["ooo.host_split"],
  },
  {
    key: "transit",
    criteria: "CC6.7",
    title: "Traffic uses HTTPS",
    statement: "Customer and admin traffic to tryesi.com and OOO Core uses HTTPS.",
    owner: "Release owner",
    cadence: "Quarterly",
    testKeys: [],
  },
  {
    key: "incidents",
    criteria: "CC7.2",
    title: "Incidents are logged",
    statement: "User-facing bugs and security incidents are recorded in Admin Issues with the surface and the fix.",
    owner: "Issue owner",
    cadence: "Each incident",
    testKeys: [],
  },
  {
    key: "change-mgmt",
    criteria: "CC8.1",
    title: "Production changes are reviewed",
    statement:
      "Changes that hit tryesi.com follow the release train: pull request, esi-test, main, then Promote. main should require a pull request.",
    owner: "Release owner",
    cadence: "Each change",
    testKeys: ["github.main_protection"],
  },
  {
    key: "vendors",
    criteria: "CC9.2",
    title: "Subprocessors are listed",
    statement: "Vendors that hold customer data or production credentials are listed here with a review date and a DPA flag.",
    owner: "Security owner",
    cadence: "Quarterly",
    testKeys: [],
  },
];

export const TRUST_TESTS: TrustTestDef[] = [
  {
    key: "admin.least_privilege",
    title: "Team admin defaults exclude sensitive capabilities",
    controlKey: "least-privilege",
    kind: "automated",
    source: "Admin capability list",
  },
  {
    key: "ooo.host_split",
    title: "Test Core and main Core use different hosts",
    controlKey: "host-split",
    kind: "automated",
    source: "OOO host config",
  },
  {
    key: "github.main_protection",
    title: "main requires a pull request",
    controlKey: "change-mgmt",
    kind: "automated",
    source: "GitHub branch protection",
  },
];

export const TRUST_POLICIES: TrustPolicy[] = [
  {
    key: "access-control",
    title: "Access control",
    body: "Admin OS access is capability-gated. Finance, people ops, and roster edits are not in the default team admin set. Customer company SSO and SCIM are separate from staff access.",
  },
  {
    key: "change-management",
    title: "Change management",
    body: "Production web changes land through the release train: branch, pull request, staging and esi-test, main and p4x2q8, then Promote for tryesi.com. Production migrations are applied manually.",
  },
  {
    key: "incident-response",
    title: "Incident response",
    body: "User-facing bugs are recorded in Admin Issues. Security incidents are logged there with the surface, the impact, and the fix. Rotate tokens if a device or personal access token is lost.",
  },
  {
    key: "vendor-management",
    title: "Vendor management",
    body: "Vendors that hold customer data or production credentials are listed in Trust. A review date and DPA flag are recorded before a vendor is treated as reviewed.",
  },
];

export const TRUST_VENDORS: TrustVendor[] = [
  {
    key: "vercel",
    name: "Vercel",
    role: "ESI web hosting",
    dataShared: "Application traffic and deployment env",
  },
  {
    key: "supabase",
    name: "Supabase",
    role: "Auth and database",
    dataShared: "Accounts and production application data",
  },
  {
    key: "aws",
    name: "AWS",
    role: "OOO Core",
    dataShared: "Engine traffic and customer project data on the main host",
  },
  {
    key: "github",
    name: "GitHub",
    role: "Source and releases",
    dataShared: "Code, pull requests, and release artifacts",
  },
  {
    key: "stripe",
    name: "Stripe",
    role: "Billing",
    dataShared: "Customer billing identity and subscription state",
  },
  {
    key: "google",
    name: "Google",
    role: "Sign-in",
    dataShared: "Account email used to sign in",
  },
];

export function trustControl(key: string): TrustControl | undefined {
  return TRUST_CONTROLS.find((c) => c.key === key);
}

export function trustTest(key: string): TrustTestDef | undefined {
  return TRUST_TESTS.find((t) => t.key === key);
}

export function trustPolicy(key: string): TrustPolicy | undefined {
  return TRUST_POLICIES.find((p) => p.key === key);
}

export function trustVendor(key: string): TrustVendor | undefined {
  return TRUST_VENDORS.find((v) => v.key === key);
}
