export type PrepChecklistItem = {
  id: string;
  label: string;
  done: boolean;
  auto?: boolean;
};

export type PrepBookingKind =
  | "intro"
  | "office"
  | "careers_interview"
  | "head_lead_screen"
  | "sales_demo"
  | "ops_block";

export const INTRO_CALL_PREP_TEMPLATE: Omit<PrepChecklistItem, "done">[] = [
  { id: "review-app", label: "Review beta application & email in admin", auto: true },
  { id: "open-threads", label: "Read their Beta Lounge posts (if any)", auto: true },
  { id: "codes-left", label: "Confirm invite codes available in pool", auto: true },
  { id: "demo-tm", label: "Prepare Time machine + vault demo flow" },
  { id: "questions", label: "List 2-3 questions to qualify fit" },
  { id: "followup", label: "Plan follow-up if they need more time" },
];

export const OFFICE_HOURS_PREP_TEMPLATE: Omit<PrepChecklistItem, "done">[] = [
  { id: "open-threads", label: "Review member's open lounge threads", auto: true },
  { id: "subscription", label: "Check subscription / invite status", auto: true },
  { id: "access-issues", label: "Note any #access-help posts from them", auto: true },
  { id: "repro-steps", label: "Reproduce reported bug if applicable" },
  { id: "docs-links", label: "Gather changelog + docs links to share" },
  { id: "next-steps", label: "Define clear next steps before call ends" },
];

export const SALES_DEMO_PREP_TEMPLATE: Omit<PrepChecklistItem, "done">[] = [
  { id: "review-inquiry", label: "Read sales inquiry (topic, company, message)", auto: true },
  { id: "priority", label: "Confirm call priority / who should join", auto: true },
  { id: "enterprise-story", label: "Prep Enterprise Chronicle + SSO / roles story" },
  { id: "security", label: "Have security / DPA talking points ready if needed" },
  { id: "pricing", label: "Know volume licensing / pilot path" },
  { id: "followup", label: "Define next step (pilot, proposal, or decline)" },
];

export const CAREERS_INTERVIEW_PREP_TEMPLATE: Omit<PrepChecklistItem, "done">[] = [
  { id: "review-app", label: "Read application + project note", auto: true },
  { id: "role-fit", label: "Confirm role expectations for this screen" },
  { id: "questions", label: "Prep 3 interview questions" },
  { id: "next-steps", label: "Decide advance / hold / decline path" },
];

function templateFor(kind: PrepBookingKind): Omit<PrepChecklistItem, "done">[] {
  if (kind === "ops_block") return [];
  if (kind === "office") return OFFICE_HOURS_PREP_TEMPLATE;
  if (kind === "sales_demo") return SALES_DEMO_PREP_TEMPLATE;
  if (kind === "careers_interview" || kind === "head_lead_screen") {
    return CAREERS_INTERVIEW_PREP_TEMPLATE;
  }
  return INTRO_CALL_PREP_TEMPLATE;
}

/** Map any booking_kind to a prep template family. */
export function prepKindFromBookingKind(kind: string): PrepBookingKind {
  if (kind === "ops_block") return "ops_block";
  if (kind === "office") return "office";
  if (kind === "sales_demo") return "sales_demo";
  if (kind === "careers_interview") return "careers_interview";
  if (kind === "head_lead_screen") return "head_lead_screen";
  return "intro";
}

export function defaultChecklist(
  bookingKind: PrepBookingKind | "intro" | "office",
  autoLabels: string[] = [],
): PrepChecklistItem[] {
  const kind = prepKindFromBookingKind(bookingKind);
  const template = templateFor(kind);
  const autoSet = new Set(autoLabels);
  return template.map((item) => ({
    ...item,
    done: item.auto ? autoSet.has(item.id) : false,
  }));
}

export function mergeChecklist(
  existing: PrepChecklistItem[] | null | undefined,
  bookingKind: PrepBookingKind | "intro" | "office",
  autoLabels: string[] = [],
): PrepChecklistItem[] {
  if (existing?.length) return existing;
  return defaultChecklist(bookingKind, autoLabels);
}

export function bookingKindLabel(kind: string): string {
  switch (kind) {
    case "ops_block":
      return "Ops todo";
    case "sales_demo":
      return "Sales demo";
    case "careers_interview":
      return "Careers interview";
    case "head_lead_screen":
      return "Head Lead screen";
    case "office":
      return "Office hours";
    case "intro":
    default:
      return "Beta intro";
  }
}
