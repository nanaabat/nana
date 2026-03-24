import { describe, expect, test } from "vitest";
import { getOrCreateRequestId, jsonError } from "@/lib/api/http-error";

describe("api http helpers", () => {
  test("echoes incoming X-Request-Id", () => {
    const req = new Request("http://localhost/api/me", {
      headers: { "X-Request-Id": "abc-123" },
    });
    expect(getOrCreateRequestId(req)).toBe("abc-123");
  });

  test("jsonError includes code and request_id", async () => {
    const req = new Request("http://localhost/x");
    const res = jsonError(req, 400, { code: "bad", message: "Nope", module: "OOO-MAP-1" });
    expect(res.status).toBe(400);
    const j = await res.json();
    expect(j.code).toBe("bad");
    expect(j.request_id).toBeDefined();
    expect(j.module).toBe("OOO-MAP-1");
    expect(res.headers.get("X-Request-Id")).toBe(j.request_id);
  });
});
