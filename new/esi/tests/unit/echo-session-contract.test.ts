import { describe, expect, it } from "vitest";
import {
  ECHO_LOCAL_PROFILES_DIR_RELATIVE,
  ECHO_SESSION_CONFIG_KEYS,
  ECHO_SESSION_CONTRACT_VERSION,
  ECHO_SESSION_LAW_SUMMARY,
  ECHO_SESSION_PROACTIVE_REFRESH_SEC,
  ECHO_SESSION_REFRESH_LOCK_SUFFIX,
  ECHO_SESSION_REFRESH_PATH,
  ECHO_SESSION_STATUS_PATH,
} from "@/lib/echo/echo-session-contract";

describe("Echo session contract (Law 8)", () => {
  it("exposes stable renewal endpoints and proactive window", () => {
    expect(ECHO_SESSION_CONTRACT_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    expect(ECHO_SESSION_PROACTIVE_REFRESH_SEC).toBe(600);
    expect(ECHO_SESSION_STATUS_PATH).toBe("/api/ooo/session");
    expect(ECHO_SESSION_REFRESH_PATH).toBe("/api/desktop/auth/refresh");
    expect(ECHO_SESSION_REFRESH_LOCK_SUFFIX).toBe(".refresh.lock");
  });

  it("requires refreshToken and activeProfile in local config schema", () => {
    expect(ECHO_SESSION_CONFIG_KEYS).toContain("refreshToken");
    expect(ECHO_SESSION_CONFIG_KEYS).toContain("activeProfile");
    expect(ECHO_LOCAL_PROFILES_DIR_RELATIVE).toBe(".esi/profiles");
    expect(ECHO_SESSION_LAW_SUMMARY.toLowerCase()).toContain("no expiration");
    expect(ECHO_SESSION_LAW_SUMMARY.toLowerCase()).toContain("profiles");
  });
});
