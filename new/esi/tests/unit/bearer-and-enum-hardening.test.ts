import { describe, expect, it } from "vitest";
import { assertTrainingIngestAllowed } from "@/lib/security/chronicle-ai-guardrails";
import { POST as checkAccount } from "@/app/api/auth/check-account/route";

describe("account enumeration closed", () => {
  it("check-account always returns configured:true and never exists", async () => {
    const res = await checkAccount(
      new Request("https://tryesi.com/api/auth/check-account", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "203.0.113.99",
        },
        body: JSON.stringify({ email: "anyone@example.com" }),
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body).toEqual({ configured: true });
    expect(body).not.toHaveProperty("exists");
  });
});

describe("bearer token TTLs", () => {
  it("keeps Issue Care, careers book, and test-station links at most 12h", async () => {
    const { FORM_TOKEN_TTL_SEC, CAREERS_BOOK_TTL_SEC, TEST_STATION_TOKEN_TTL_SEC } =
      await import("@/lib/security/bearer-token-limits");
    expect(FORM_TOKEN_TTL_SEC).toBe(60 * 60 * 12);
    expect(CAREERS_BOOK_TTL_SEC).toBe(60 * 60 * 12);
    expect(TEST_STATION_TOKEN_TTL_SEC).toBe(60 * 60 * 12);
  });
});

describe("training ingest poison surface", () => {
  it("refuses training ingest while Chronicle AI training flag is off", () => {
    const r = assertTrainingIngestAllowed();
    expect(r.ok).toBe(false);
  });
});
