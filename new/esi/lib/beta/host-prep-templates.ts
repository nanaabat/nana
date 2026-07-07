export type PrepChecklistItem = {
  id: string;
  label: string;
  done: boolean;
  auto?: boolean;
};

export const INTRO_CALL_PREP_TEMPLATE: Omit<PrepChecklistItem, "done">[] = [
  { id: "review-app", label: "Review beta application & email in admin", auto: true },
  { id: "open-threads", label: "Read their Beta Lounge posts (if any)", auto: true },
  { id: "codes-left", label: "Confirm invite codes available in pool", auto: true },
  { id: "demo-tm", label: "Prepare Time machine + vault demo flow" },
  { id: "questions", label: "List 2–3 questions to qualify fit" },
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

export function defaultChecklist(
  bookingKind: "intro" | "office",
  autoLabels: string[] = []
): PrepChecklistItem[] {
  const template = bookingKind === "intro" ? INTRO_CALL_PREP_TEMPLATE : OFFICE_HOURS_PREP_TEMPLATE;
  const autoSet = new Set(autoLabels);
  return template.map((item) => ({
    ...item,
    done: item.auto ? autoSet.has(item.id) : false,
  }));
}

export function mergeChecklist(
  existing: PrepChecklistItem[] | null | undefined,
  bookingKind: "intro" | "office",
  autoLabels: string[] = []
): PrepChecklistItem[] {
  if (existing?.length) return existing;
  return defaultChecklist(bookingKind, autoLabels);
}
