/** US employment / founder hiring checklist — what must be on file. */

export type UsaEmploymentChecklistItem = {
  id: string;
  label: string;
  detail: string;
  appliesTo: Array<"employee" | "contractor" | "intern" | "founder" | "advisor">;
};

export const USA_EMPLOYMENT_CHECKLIST: UsaEmploymentChecklistItem[] = [
  {
    id: "offer_letter",
    label: "Signed offer / founder letter",
    detail: "Cash + equity terms in writing before start.",
    appliesTo: ["employee", "intern", "founder", "contractor", "advisor"],
  },
  {
    id: "i9",
    label: "Form I-9 (W-2 employees)",
    detail: "Identity + work authorization within 3 business days of start.",
    appliesTo: ["employee", "intern"],
  },
  {
    id: "w4",
    label: "Form W-4",
    detail: "Federal withholding for employees.",
    appliesTo: ["employee", "intern"],
  },
  {
    id: "state_tax",
    label: "State tax / new-hire forms",
    detail: "Work-state withholding and new-hire reporting.",
    appliesTo: ["employee", "intern"],
  },
  {
    id: "w9",
    label: "Form W-9 (1099)",
    detail: "For contractors / some advisors paid as vendors.",
    appliesTo: ["contractor", "advisor"],
  },
  {
    id: "ip_assignment",
    label: "IP / invention assignment",
    detail: "CIIAA or equivalent.",
    appliesTo: ["employee", "intern", "contractor", "founder", "advisor"],
  },
  {
    id: "equity_docs",
    label: "Equity grant docs",
    detail: "Option/RSU/share agreement + board consent when required.",
    appliesTo: ["employee", "intern", "founder", "advisor"],
  },
  {
    id: "benefits_enroll",
    label: "Benefits enrollment (if any)",
    detail: "Health / 401(k) windows noted even if deferred.",
    appliesTo: ["employee"],
  },
  {
    id: "payroll_setup",
    label: "Payroll / ACH set up",
    detail: "Gusto/Rippling/etc. or founder draw process.",
    appliesTo: ["employee", "intern", "founder"],
  },
];

export function checklistForRelationship(
  relationship: string,
): UsaEmploymentChecklistItem[] {
  return USA_EMPLOYMENT_CHECKLIST.filter((item) =>
    item.appliesTo.includes(relationship as UsaEmploymentChecklistItem["appliesTo"][number]),
  );
}
