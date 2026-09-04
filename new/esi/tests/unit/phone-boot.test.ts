import { describe, expect, it, beforeEach } from "vitest";
import {
  isPhoneHomeReady,
  notifyPhoneHomeReady,
  resetPhoneHomeReadyForTests,
  waitForPhoneHomeReady,
} from "@/lib/ii1/phone-boot";

describe("phone boot ready gate", () => {
  beforeEach(() => {
    resetPhoneHomeReadyForTests();
  });

  it("starts not ready", () => {
    expect(isPhoneHomeReady()).toBe(false);
  });

  it("resolves waiters when home notifies ready", async () => {
    const pending = waitForPhoneHomeReady();
    expect(isPhoneHomeReady()).toBe(false);
    notifyPhoneHomeReady();
    await pending;
    expect(isPhoneHomeReady()).toBe(true);
  });
});
