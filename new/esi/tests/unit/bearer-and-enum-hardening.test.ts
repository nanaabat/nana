import { describe, expect, it } from "vitest";
import {
  CAREERS_BOOK_TTL_SEC,
  FORM_TOKEN_TTL_SEC,
} from "@/lib/security/bearer-token-limits";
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
  it("keeps Issue Care and careers book links short-lived", () => {
    expect(FORM_TOKEN_TTL_SEC).toBe(60 * 60 * 12);
    expect(CAREERS_BOOK_TTL_SEC).toBe(60 * 60 * 24);
    expect(FORM_TOKEN_TTL_SEC).toBeLessThanOrEqual(60 * 60 * 24);
    expect(CAREERS_BOOK_TTL_SEC).toBeLessThanOrEqual(60 * 60 * 24 * 3);
  });
});

describe("training ingest poison surface", () => {
  it("refuses training ingest while Chronicle AI training flag is off", () => {
    const r = assertTrainingIngestAllowed();
    expect(r.ok).toBe(false);
  });
});
