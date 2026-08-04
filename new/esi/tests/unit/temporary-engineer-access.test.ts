import { describe, expect, it } from "vitest";
import {
  isTempEngineerAccessLive,
  type TempEngineerAccessRow,
} from "@/lib/db/temporary-engineer-access";

function row(partial: Partial<TempEngineerAccessRow>): TempEngineerAccessRow {
  return {
    id: "1",
    name: "Ada",
    email: "ada@example.com",
    user_id: "u1",
    status: "active",
    agreement_sign_token: null,
    agreement_email_sent_at: null,
    agreement_signed_at: "2026-08-01T00:00:00.000Z",
    agreement_version: "2026-08-03",
    agreement_signed_ip: null,
    agreement_signed_user_agent: null,
    access_start_at: null,
    access_end_at: null,
    systems_in_scope: "GitHub",
    scope_notes: null,
    compensation_summary: "Unpaid",
    github_username: null,
    github_provisioned_at: null,
    docs_access_granted_at: null,
    ooo_models_granted_at: null,
    admin_note: null,
    invited_by: "admin@tryesi.com",
    terminated_at: null,
    terminated_by: null,
    terminate_reason: null,
    created_at: "2026-08-01T00:00:00.000Z",
    updated_at: "2026-08-01T00:00:00.000Z",
    ...partial,
  };
}

describe("isTempEngineerAccessLive", () => {
  it("is live when active and signed", () => {
    expect(isTempEngineerAccessLive(row({}), new Date("2026-08-03T12:00:00.000Z"))).toBe(true);
  });

  it("is not live when invited or terminated", () => {
    expect(isTempEngineerAccessLive(row({ status: "invited" }))).toBe(false);
    expect(isTempEngineerAccessLive(row({ status: "terminated" }))).toBe(false);
  });

  it("respects access window", () => {
    const now = new Date("2026-08-03T12:00:00.000Z");
    expect(
      isTempEngineerAccessLive(
        row({ access_start_at: "2026-08-10T00:00:00.000Z" }),
        now,
      ),
    ).toBe(false);
    expect(
      isTempEngineerAccessLive(row({ access_end_at: "2026-08-01T00:00:00.000Z" }), now),
    ).toBe(false);
  });
});
