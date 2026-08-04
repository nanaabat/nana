import { describe, expect, it } from "vitest";
import { buildSimpleTextPdf } from "@/lib/legal/simple-text-pdf";
import { buildTempEngineerAgreementPlainText } from "@/lib/legal/temp-engineer-agreement-copy";

describe("buildSimpleTextPdf", () => {
  it("returns a PDF header and EOF for agreement packets", () => {
    const plain = buildTempEngineerAgreementPlainText({
      engineerName: "Joachim Asare",
      engineerEmail: "asare.joachim@gmail.com",
      status: "active",
      agreementVersion: "2026-08-03b",
      signedAt: "2026-08-04T00:00:00.000Z",
      signedIp: "1.2.3.4",
      signedUserAgent: "TestAgent",
      accessStartAt: "2026-08-04T00:00:00.000Z",
      accessEndAt: null,
      systemsInScope: "GitHub, OOO models, docs",
      compensationSummary: "Unpaid",
      invitedBy: "admin@tryesi.com",
      generatedAt: "2026-08-04T01:00:00.000Z",
    });
    const pdf = buildSimpleTextPdf(plain);
    const asText = Buffer.from(pdf).toString("latin1");
    expect(asText.startsWith("%PDF-1.4")).toBe(true);
    expect(asText.includes("%%EOF")).toBe(true);
    expect(asText.includes("SIGNATURE RECORD")).toBe(true);
    expect(asText.includes("Joachim Asare")).toBe(true);
  });
});
