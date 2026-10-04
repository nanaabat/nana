import {
  TRUST_BOUNDARY,
  TRUST_CONTROLS,
  TRUST_POLICIES,
  TRUST_POLICY_VERSION,
  TRUST_RISKS,
  TRUST_TESTS,
  TRUST_VENDORS,
} from "@/lib/trust/catalog";

export type TrustCheckStatus = "pass" | "fail" | "unavailable";

export type TrustEvidence = {
  id: string;
  testKey: string;
  status: TrustCheckStatus;
  summary: string;
  actorEmail: string;
  createdAt: string;
};

export type TrustException = {
  id: string;
  controlKey: string;
  reason: string;
  acceptedBy: string;
  expiresOn: string;
  createdAt: string;
};

export type TrustPolicyAck = {
  policyKey: string;
  policyVersion: string;
  email: string;
  createdAt: string;
};

export type TrustVendorReview = {
  vendorKey: string;
  reviewedOn: string | null;
  dpaOnFile: boolean;
  notes: string;
};

export type TrustRuntime = {
  dbReady: boolean;
  dbMessage: string | null;
  evidence: TrustEvidence[];
  exceptions: TrustException[];
  acks: TrustPolicyAck[];
  reviews: TrustVendorReview[];
};

export type TrustSnapshot = {
  dbReady: boolean;
  dbMessage: string | null;
  policyVersion: string;
  boundary: typeof TRUST_BOUNDARY;
  risks: typeof TRUST_RISKS;
  controls: typeof TRUST_CONTROLS;
  tests: Array<(typeof TRUST_TESTS)[number] & { last: TrustEvidence | null }>;
  evidence: TrustEvidence[];
  exceptions: Array<TrustException & { open: boolean }>;
  policies: Array<
    (typeof TRUST_POLICIES)[number] & {
      acknowledgedBy: string[];
    }
  >;
  vendors: Array<
    (typeof TRUST_VENDORS)[number] & {
      dpaOnFile: boolean;
      reviewedOn: string | null;
      notes: string;
    }
  >;
};

export function emptyTrustRuntime(dbMessage: string | null = null): TrustRuntime {
  return {
    dbReady: false,
    dbMessage,
    evidence: [],
    exceptions: [],
    acks: [],
    reviews: [],
  };
}

export function exceptionStillOpen(expiresOn: string, today = utcDate()): boolean {
  return expiresOn >= today;
}

export function utcDate(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function buildTrustSnapshot(runtime: TrustRuntime, today = utcDate()): TrustSnapshot {
  const latest = new Map<string, TrustEvidence>();
  for (const row of runtime.evidence) {
    const prev = latest.get(row.testKey);
    if (!prev || row.createdAt > prev.createdAt) latest.set(row.testKey, row);
  }
  return {
    dbReady: runtime.dbReady,
    dbMessage: runtime.dbMessage,
    policyVersion: TRUST_POLICY_VERSION,
    boundary: TRUST_BOUNDARY,
    risks: TRUST_RISKS,
    controls: TRUST_CONTROLS,
    tests: TRUST_TESTS.map((test) => ({ ...test, last: latest.get(test.key) ?? null })),
    evidence: runtime.evidence,
    exceptions: runtime.exceptions.map((row) => ({
      ...row,
      open: exceptionStillOpen(row.expiresOn, today),
    })),
    policies: TRUST_POLICIES.map((policy) => ({
      ...policy,
      acknowledgedBy: runtime.acks
        .filter((row) => row.policyKey === policy.key && row.policyVersion === TRUST_POLICY_VERSION)
        .map((row) => row.email),
    })),
    vendors: TRUST_VENDORS.map((vendor) => {
      const review = runtime.reviews.find((row) => row.vendorKey === vendor.key);
      return {
        ...vendor,
        dpaOnFile: review?.dpaOnFile ?? false,
        reviewedOn: review?.reviewedOn ?? null,
        notes: review?.notes ?? "",
      };
    }),
  };
}
