import {
  COMPANY_DBA,
  COMPANY_LEGAL_NAME,
  COMPANY_SITE,
  TEMP_ENGINEER_AGREEMENT,
} from "@/lib/legal/beta-program-agreements";

export type TempEngineerAgreementSection = {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
};

/** Canonical text for the legal page, engineer portal, and signed PDF. */
export function getTempEngineerAgreementSections(): TempEngineerAgreementSection[] {
  return [
    {
      id: "purpose",
      title: "1. Purpose and temporary access",
      paragraphs: [
        `Company grants you temporary, personal, non-transferable, revocable access to certain systems and Confidential Information so you can provide limited technical assistance (the "Services"). Access may include GitHub repositories, OOO models, and product documents as Company authorizes. You do not receive Admin OS access.`,
      ],
      bullets: [
        "Use only accounts and channels Company authorizes.",
        "Do not share credentials or expand access for others.",
        "Access ends on the Access End Date in your invite, or earlier if Company terminates access.",
      ],
    },
    {
      id: "contractor",
      title: "2. Independent contractor status",
      paragraphs: [],
      bullets: [
        "You are an independent contractor, not an employee, partner, or agent with authority to bind Company.",
        "Nothing here creates employment, benefits, unemployment coverage, or equity unless a separate signed writing says so.",
        "You are responsible for your own taxes and tools unless Company provides them.",
      ],
    },
    {
      id: "nda",
      title: "3. Non-disclosure (NDA) and confidentiality",
      paragraphs: [
        `"Confidential Information" means all non-public information relating to ${COMPANY_LEGAL_NAME}, ${COMPANY_DBA}, products, code, designs, architecture, OOO models, infrastructure, customers, docs, credentials, metrics, pricing, roadmaps, and unreleased features, including anything you see, hear, download, or are shown during this engagement.`,
        "You agree to keep Confidential Information strictly confidential and to use it only to perform the Services for Company.",
      ],
      bullets: [
        "Do not disclose Confidential Information to any third party without prior written consent.",
        "Do not copy Confidential Information to personal drives, personal email, or unauthorized tools.",
        "Do not use Confidential Information to compete with Company or to help any other person or company.",
        "Return or securely destroy Company materials within 3 business days after access ends, when Company asks.",
        "Confidentiality survives for five (5) years after access ends, and for trade secrets for as long as they remain trade secrets.",
      ],
    },
    {
      id: "ip",
      title: "4. Intellectual property (Company owns what you see, write, and contribute)",
      paragraphs: [
        `All intellectual property in ${COMPANY_DBA} products, software, OOO models, documents, designs, know-how, and related materials remains the exclusive property of ${COMPANY_LEGAL_NAME} and its licensors. Access does not transfer ownership to you.`,
        "You may not use, copy, modify, publish, license, sell, commercialize, or otherwise exploit anything Company shows you, or any derivative of it, for your own benefit or for anyone else, except as needed to perform the Services for Company during the access period.",
        `Everything you write, code, design, document, suggest, review, commit, push, or otherwise contribute during this engagement (including pull requests, comments, configs, prompts, and feedback) is Work Product owned by ${COMPANY_LEGAL_NAME}.`,
      ],
      bullets: [
        `You hereby irrevocably assign to ${COMPANY_LEGAL_NAME} all right, title, and interest worldwide in Work Product, including inventions, code, scripts, documentation, fixes, ideas, feedback, designs, and materials you create or contribute in connection with the Services or using Confidential Information, including all intellectual property rights in Work Product.`,
        "To the extent eligible, Work Product is a work made for hire for Company under U.S. copyright law. If any Work Product is not a work made for hire, the assignment still applies.",
        "You keep only pre-existing IP you developed before this engagement without use of Confidential Information. If you include it in Work Product, you grant Company a perpetual, irrevocable, worldwide, royalty-free, transferable, sublicensable license to use, modify, distribute, and commercialize it as part of Company products.",
        "You will not claim ownership of, or file patents, trademarks, or other IP claims based on, Confidential Information, Company materials, or Work Product.",
        "You may not reuse Work Product for yourself or others after the engagement ends.",
      ],
    },
    {
      id: "no-sell",
      title: "5. No use, sale, or competing products",
      paragraphs: [
        "You will not sell, license, rent, publish, open-source, demo publicly, or commercially exploit Confidential Information, Company materials, or Work Product.",
        "You will not build, assist, or advise on a product or service that uses or is substantially derived from Confidential Information or anything shown to you under this Agreement.",
      ],
      bullets: [
        "No portfolio, blog, talk, social post, or public demo of Company materials without prior written consent.",
        "No training of third-party AI models on Confidential Information.",
        "These restrictions survive termination for as long as the information remains non-public or is a trade secret.",
      ],
    },
    {
      id: "security",
      title: "6. Security and acceptable use",
      paragraphs: [],
      bullets: [
        "Do not share passwords, API keys, or MFA codes.",
        "Do not disable logging or security controls.",
        "Access only what you need for the Services.",
        "Company may monitor authorized system access for security and compliance.",
      ],
    },
    {
      id: "termination",
      title: "7. Term and termination",
      paragraphs: [],
      bullets: [
        "Either party may end access with written notice (email is enough).",
        "Company may terminate immediately for breach of confidentiality, IP, security, or acceptable-use terms, or if continued access creates risk.",
        "On termination, portal access ends and GitHub, OOO models, and docs access should be revoked. NDA and IP terms survive.",
      ],
    },
    {
      id: "general",
      title: "8. General",
      paragraphs: [],
      bullets: [
        "Governing law: State of Delaware, USA, excluding conflict-of-law rules, unless mandatory local law requires otherwise.",
        "Acceptance is by signing in, checking \"I accept\", and submitting. Company keeps a record (time, version, IP, and related metadata) and may download a signed PDF packet.",
        "Not legal advice. Have counsel review for employment classification or local compliance when needed.",
      ],
    },
  ];
}

export function getTempEngineerAgreementIntro(): string {
  return `This Agreement is between ${COMPANY_LEGAL_NAME} doing business as ${COMPANY_DBA} (${COMPANY_SITE}) ("Company", "we") and the individual named in the invite ("Engineer", "you"). The Effective Date is the date you submit acceptance while signed in. This Agreement includes a non-disclosure agreement (NDA), intellectual property assignment, and temporary access terms. By signing you also agree to the Terms of Service and Privacy Policy.`;
}

export function getTempEngineerAgreementAcceptanceBlurb(): string {
  return `Sign in with the invited email, read the full agreement, check "I accept", and submit. After signing, use the engineer portal (not Admin OS) for access status. Company may download a PDF of this agreement and your signature record.`;
}

export type TempEngineerSignaturePacket = {
  engineerName: string;
  engineerEmail: string;
  status: string;
  agreementVersion: string;
  signedAt: string | null;
  signedIp: string | null;
  signedUserAgent: string | null;
  accessStartAt: string | null;
  accessEndAt: string | null;
  systemsInScope: string;
  compensationSummary: string;
  invitedBy: string | null;
  generatedAt: string;
};

export function buildTempEngineerAgreementPlainText(
  packet: TempEngineerSignaturePacket,
): string {
  const lines: string[] = [
    TEMP_ENGINEER_AGREEMENT.title,
    `${COMPANY_LEGAL_NAME} d/b/a ${COMPANY_DBA} (${COMPANY_SITE})`,
    `Document version: ${packet.agreementVersion}`,
    `Generated: ${packet.generatedAt}`,
    "",
    "SIGNATURE RECORD",
    `Engineer name: ${packet.engineerName}`,
    `Engineer email: ${packet.engineerEmail}`,
    `Status: ${packet.status}`,
    `Signed at: ${packet.signedAt || "Not signed"}`,
    `Signed IP: ${packet.signedIp || "-"}`,
    `User agent: ${packet.signedUserAgent || "-"}`,
    `Access start: ${packet.accessStartAt || "-"}`,
    `Access end: ${packet.accessEndAt || "-"}`,
    `Systems in scope: ${packet.systemsInScope}`,
    `Compensation: ${packet.compensationSummary}`,
    `Invited by: ${packet.invitedBy || "-"}`,
    "",
    "AGREEMENT TEXT",
    getTempEngineerAgreementIntro(),
    "",
  ];

  for (const section of getTempEngineerAgreementSections()) {
    lines.push(section.title);
    for (const p of section.paragraphs) lines.push(p);
    for (const b of section.bullets ?? []) lines.push(`- ${b}`);
    lines.push("");
  }

  lines.push("9. Acceptance");
  lines.push(getTempEngineerAgreementAcceptanceBlurb());
  lines.push("");
  if (packet.signedAt) {
    lines.push(
      `ELECTRONIC SIGNATURE: ${packet.engineerName} <${packet.engineerEmail}> accepted version ${packet.agreementVersion} on ${packet.signedAt}.`,
    );
  } else {
    lines.push("ELECTRONIC SIGNATURE: Not yet recorded.");
  }
  return lines.join("\n");
}
