import { describe, expect, it } from "vitest";
import { buildSimpleTextPdf } from "@/lib/legal/simple-text-pdf";
import { buildTempEngineerAgreementPlainText } from "@/lib/legal/temp-engineer-agreement-copy";
import { buildAllSignedTempEngineerAgreementsPdf } from "@/lib/legal/temp-engineer-agreement-pdf";
import type { TempEngineerAccessRow } from "@/lib/db/temporary-engineer-access";

describe("buildSimpleTextPdf", () => {
  it("returns a PDF header and EOF for agreement packets", () => {
    const plain = buildTempEngineerAgreementPlainText({
      engineerName: "Joachim Asare",
      engineerEmail: "asare.joachim@gmail.com",
      status: "active",
      agreementVersion: "2026-08-04.5",
      signedAt: "2026-08-04T00:00:00.000Z",
      signedIp: "1.2.3.4",
      signedUserAgent: "TestAgent",
      accessStartAt: "2026-08-04T00:00:00.000Z",
      accessEndAt: null,
      systemsInScope: "GitHub, OOO models, docs",
      compensationSummary: "Unpaid / limited voluntary assistance",
      invitedBy: "admin@tryesi.com",
      generatedAt: "2026-08-04T01:00:00.000Z",
    });
    expect(plain).toContain("What stays yours");
    expect(plain).toContain("Company-protected work");
    expect(plain).toContain("not employment");
    expect(plain).not.toContain("independent contractor");
    const pdf = buildSimpleTextPdf(plain);
    const asText = Buffer.from(pdf).toString("latin1");
    expect(asText.startsWith("%PDF-1.4")).toBe(true);
    expect(asText.includes("%%EOF")).toBe(true);
    expect(asText.includes("SIGNATURE RECORD")).toBe(true);
    expect(asText.includes("Joachim Asare")).toBe(true);
    expect(asText.includes("write, code, design")).toBe(true);
  });

  it("packs all signed agreements into one PDF", () => {
    const base = {
      user_id: null,
      agreement_sign_token: null,
      agreement_email_sent_at: null,
      agreement_version: "2026-08-04.5",
      agreement_signed_ip: null,
      agreement_signed_user_agent: null,
      access_start_at: null,
      access_end_at: null,
      systems_in_scope: "GitHub",
      scope_notes: null,
      compensation_summary: "Unpaid / limited voluntary assistance",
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
    } satisfies Partial<TempEngineerAccessRow>;

    const rows: TempEngineerAccessRow[] = [
      {
        ...(base as TempEngineerAccessRow),
        id: "1",
        name: "Ada",
        email: "ada@example.com",
        status: "active",
        agreement_signed_at: "2026-08-02T00:00:00.000Z",
      },
      {
        ...(base as TempEngineerAccessRow),
        id: "2",
        name: "Unsigned",
        email: "u@example.com",
        status: "invited",
        agreement_signed_at: null,
      },
    ];

    const pdf = buildAllSignedTempEngineerAgreementsPdf(rows);
    const asText = Buffer.from(pdf).toString("latin1");
    expect(asText.includes("SIGNED AGREEMENTS PACK")).toBe(true);
    expect(asText.includes("Ada")).toBe(true);
    expect(asText.includes("Unsigned")).toBe(false);
  });
});
