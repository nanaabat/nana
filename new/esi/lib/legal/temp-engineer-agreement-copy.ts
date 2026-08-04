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
      title: "1. Purpose: volunteer temporary technical assistance and company protection",
      paragraphs: [
        "This Agreement has two goals that are both intentional and clear: (1) you provide limited volunteer, unpaid temporary technical assistance (the \"Assistance\"); and (2) Company protects its Confidential Information, systems, and intellectual property.",
        `Company grants you temporary, personal, non-transferable, revocable access to certain systems and Confidential Information solely so you can provide the Assistance. Access may include GitHub repositories, OOO models, and product documents as Company authorizes. You do not receive Admin OS access.`,
      ],
      bullets: [
        "Use only accounts and channels Company authorizes.",
        "Do not share credentials or expand access for others.",
        "Access ends on the Access End Date in your invite, or earlier if Company terminates access.",
        "Access is a privilege for the Assistance only, not an entitlement or ongoing right.",
      ],
    },
    {
      id: "volunteer",
      title: "2. Volunteer status (not employment)",
      paragraphs: [
        "You are a volunteer providing limited unpaid temporary technical assistance. You are not an employee, paid intern, partner, joint venturer, or agent with authority to bind Company.",
        "Nothing in this Agreement creates employment, wages, salary, benefits, unemployment insurance, workers' compensation, paid leave, equity, or any promise of future paid work or employment unless a separate signed writing says so.",
      ],
      bullets: [
        "Either you or Company may end the Assistance at any time, for any reason or no reason, with written notice (email is enough).",
        "You may do other work for others, provided you do not use or disclose Confidential Information or Work Product for anyone else.",
        "You supply your own equipment and tools unless Company expressly provides them for the Assistance.",
        "You are not authorized to speak for Company, hire anyone, incur expenses, or enter contracts on Company's behalf.",
      ],
    },
    {
      id: "no-pay",
      title: "3. Unpaid; no wages or equity under this Agreement",
      paragraphs: [
        "This engagement is volunteer and unpaid. You will not receive cash compensation, equity, or other payment for the Assistance under this Agreement.",
        "Consideration for this Agreement is the mutual promises here (including your NDA and IP promises that protect Company) and the limited opportunity to access Company systems solely to provide the Assistance. Expenses are reimbursable only if Company pre-approves them in writing.",
      ],
    },
    {
      id: "nda",
      title: "4. Non-disclosure (NDA) and confidentiality",
      paragraphs: [
        `"Confidential Information" means all non-public information relating to ${COMPANY_LEGAL_NAME}, ${COMPANY_DBA}, products, code, designs, architecture, OOO models, infrastructure, customers, docs, credentials, metrics, pricing, roadmaps, and unreleased features, including anything you see, hear, download, or are shown during this engagement.`,
        "Confidential Information does not include information you can prove: (a) is or becomes public through no fault of yours; (b) was rightfully in your possession without a confidentiality duty before disclosure by Company; (c) was independently developed without use of Confidential Information; or (d) was disclosed to you by a third party without breach of a duty to Company.",
        "You agree to keep Confidential Information strictly confidential and to use it only to perform the Assistance for Company.",
      ],
      bullets: [
        "Do not disclose Confidential Information to any third party without prior written consent.",
        "Do not copy Confidential Information to personal drives, personal email, USB drives, or unauthorized tools.",
        "Do not use Confidential Information to compete with Company or to help any other person or company.",
        "Protect Confidential Information with at least reasonable care.",
        "Notify Company promptly if you discover unauthorized access, loss, or disclosure.",
        "Return or securely destroy Company materials within 3 business days after access ends, when Company asks, and confirm in writing if asked.",
        "Confidentiality survives for five (5) years after access ends, and for trade secrets for as long as they remain trade secrets.",
      ],
    },
    {
      id: "ip",
      title: "5. Intellectual property (what is Company's and what stays yours)",
      paragraphs: [
        `All intellectual property in ${COMPANY_DBA} products, software, OOO models, documents, designs, know-how, and related materials remains the exclusive property of ${COMPANY_LEGAL_NAME} and its licensors. Access does not transfer ownership to you.`,
        "Company-protected work: anything you see about Company's products or Confidential Information, and anything you write, code, design, document, suggest, review, commit, push, or otherwise create or contribute for or in connection with the Assistance, Company systems, Company products, or Confidential Information (including pull requests, comments, configs, prompts, and feedback), is Work Product owned by Company.",
        "What stays yours: work, ideas, code, designs, and materials that are not related to Company, not created for the Assistance, and not based on Confidential Information or Company materials remain yours. This Agreement does not claim ownership of your unrelated personal or third-party projects.",
        "You may not use, copy, modify, publish, license, sell, commercialize, or otherwise exploit Confidential Information, Company materials, or Work Product for your own benefit or for anyone else, except as needed to perform the Assistance for Company during the access period.",
      ],
      bullets: [
        `You hereby irrevocably assign to ${COMPANY_LEGAL_NAME} all right, title, and interest worldwide in Work Product, including inventions, code, scripts, documentation, fixes, ideas, feedback, designs, and materials you create or contribute in connection with the Assistance, Company products, or Confidential Information, including all intellectual property rights in Work Product.`,
        "To the extent eligible, Work Product is a work made for hire for Company under U.S. copyright law. If any Work Product is not a work made for hire, the assignment still applies.",
        "To the maximum extent permitted by law, you waive (and agree not to assert) moral rights or similar rights in Work Product against Company and its licensees.",
        "You will sign documents and take reasonable actions Company requests to perfect or evidence Company's ownership (at Company's expense for out-of-pocket costs Company pre-approves).",
        "You keep Pre-Existing IP: tools, libraries, and materials you developed before this engagement, or outside it, without use of Confidential Information or Company materials. If you include Pre-Existing IP in Work Product, you still own that Pre-Existing IP, but you grant Company a perpetual, irrevocable, worldwide, royalty-free, transferable, sublicensable license to use, modify, distribute, and commercialize it as part of Company products. Disclose Pre-Existing IP before incorporating it when practical.",
        "Do not introduce code subject to a copyleft or other license that would require Company to open-source its proprietary code, unless Company pre-approves that license in writing.",
        "You will not claim ownership of, or file patents, trademarks, or other IP claims based on, Confidential Information, Company materials, or Work Product.",
        "You may not reuse Work Product for yourself or others after the engagement ends. Your unrelated work (not Work Product and not Confidential Information) is unaffected.",
      ],
    },
    {
      id: "no-sell",
      title: "6. No use, sale, or competing products",
      paragraphs: [
        "You will not sell, license, rent, publish, open-source, demo publicly, or commercially exploit Confidential Information, Company materials, or Work Product.",
        "You will not build, assist, or advise on a product or service that uses or is substantially derived from Confidential Information or anything shown to you under this Agreement.",
      ],
      bullets: [
        "No portfolio, blog, talk, social post, or public demo of Company materials without prior written consent.",
        "You may list a factual resume line about assisting Company only if Company agrees in writing (email is enough).",
        "No training of third-party AI models on Confidential Information.",
        "These restrictions survive termination for as long as the information remains non-public or is a trade secret.",
      ],
    },
    {
      id: "security",
      title: "7. Security and acceptable use",
      paragraphs: [],
      bullets: [
        "Do not share passwords, API keys, MFA codes, or session cookies.",
        "Do not disable logging, auditing, or security controls.",
        "Access only what you need for the Assistance (need to know).",
        "Follow any written security rules Company provides (including 2FA, device requirements, and approved tooling).",
        "Do not reverse engineer Company products beyond what is needed for the authorized Assistance, and do not remove proprietary notices.",
        "Company may monitor authorized system access for security and compliance.",
      ],
    },
    {
      id: "reps",
      title: "8. Your representations",
      paragraphs: [],
      bullets: [
        "You have the legal right and capacity to enter this Agreement and provide the Assistance.",
        "Your Work Product will be original to you (or properly licensed Pre-Existing IP you disclosed), and will not knowingly infringe third-party rights.",
        "You are not under any agreement that would prevent the IP assignment or confidentiality promises here.",
        "You will comply with applicable law while providing the Assistance.",
      ],
    },
    {
      id: "termination",
      title: "9. Term and termination",
      paragraphs: [],
      bullets: [
        "This Agreement starts when you submit acceptance and continues until the Access End Date, unless ended earlier.",
        "Either party may end access with written notice (email is enough).",
        "Company may terminate immediately for breach of confidentiality, IP, security, or acceptable-use terms, or if continued access creates risk.",
        "On termination, portal access ends and GitHub, OOO models, and docs access should be revoked. Return/destruction, NDA, IP, no-sell, liability, and general terms survive.",
      ],
    },
    {
      id: "liability",
      title: "10. Liability; as-is access; no future promises",
      paragraphs: [],
      bullets: [
        "Access and systems are provided \"as is\" for the limited purpose of the Assistance.",
        "To the maximum extent permitted by law, Company is not liable for indirect, incidental, special, consequential, or lost-profit damages arising from this engagement.",
        "Nothing here promises future employment, paid engagement, equity, or continued access.",
      ],
    },
    {
      id: "general",
      title: "11. General",
      paragraphs: [],
      bullets: [
        "Governing law: State of Delaware, USA, excluding conflict-of-law rules, unless mandatory local law requires otherwise.",
        "If a court finds a provision unenforceable, the rest remains in effect; the unenforceable provision will be modified to the minimum extent needed to be enforceable.",
        "This Agreement is the entire agreement on temporary access, confidentiality, and IP for the Assistance. On those topics for this engagement, this Agreement controls over conflicting general product Terms.",
        "Changes must be in a writing both parties clearly agree to (email confirmation can count).",
        "You may not assign this Agreement without Company's written consent. Company may assign to an affiliate or successor.",
        "Acceptance is by signing in, checking \"I accept\", and submitting. Company keeps a record (time, version, IP, and related metadata) and may download a signed PDF packet. Electronic acceptance is binding.",
      ],
    },
  ];
}

export function getTempEngineerAgreementIntro(): string {
  return `This Agreement is between ${COMPANY_LEGAL_NAME} doing business as ${COMPANY_DBA} (${COMPANY_SITE}) ("Company", "we") and the individual named in the invite ("Volunteer", "you"). The Effective Date is the date you submit acceptance while signed in. This is volunteer / unpaid temporary technical assistance — not employment. In exchange for limited access, you agree to confidentiality (NDA), that Company owns what you see and contribute, and related restrictions that protect Company. By signing you also agree to the Terms of Service and Privacy Policy.`;
}

export function getTempEngineerAgreementAcceptanceBlurb(): string {
  return `Sign in with the invited email, read the full agreement, check "I accept", and submit. After signing, use the assistance portal at /engineer (not Admin OS) for access status. Company may download a PDF of this agreement and your signature record.`;
}

export function getTempEngineerAgreementAcceptanceTitle(): string {
  return `${getTempEngineerAgreementSections().length + 1}. Acceptance`;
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
    `Volunteer name: ${packet.engineerName}`,
    `Volunteer email: ${packet.engineerEmail}`,
    `Status: ${packet.status}`,
    `Signed at: ${packet.signedAt || "Not signed"}`,
    `Signed IP: ${packet.signedIp || "-"}`,
    `User agent: ${packet.signedUserAgent || "-"}`,
    `Access start: ${packet.accessStartAt || "-"}`,
    `Access end: ${packet.accessEndAt || "-"}`,
    `Systems in scope: ${packet.systemsInScope}`,
    `Engagement: ${packet.compensationSummary}`,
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

  lines.push(getTempEngineerAgreementAcceptanceTitle());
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
