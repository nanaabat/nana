export const CONTACT_SALES_PATH = "/contact-sales";

export const contactSalesContact = {
  email: "support@esi.design",
  mailto: "mailto:support@esi.design",
} as const;

export const contactSalesHero = {
  line: "Design memory for the whole organization",
  body: "Enterprise puts every studio on a shared Chronicle — SSO, roles, and a path to humans when the org needs more than self-serve.",
} as const;

export const contactSalesProof = {
  quote:
    "When a studio becomes an organization, memory should travel with it. Restore any campus, any moment — without asking people to change how they create.",
  attribution: "Esi Enterprise",
  storyHref: "/enterprise",
  storyLabel: "Read the Enterprise story",
} as const;

export const contactSalesTopics = [
  { id: "enterprise", label: "Enterprise / org Chronicle" },
  { id: "security", label: "Security review / DPA" },
  { id: "licensing", label: "Volume licensing" },
  { id: "pilot", label: "Studio pilot / demo" },
  { id: "other", label: "Something else" },
] as const;

export type ContactSalesTopicId = (typeof contactSalesTopics)[number]["id"];

export function isContactSalesTopicId(value: string): value is ContactSalesTopicId {
  return contactSalesTopics.some((topic) => topic.id === value);
}

export function contactSalesTopicLabel(id: ContactSalesTopicId): string {
  return contactSalesTopics.find((topic) => topic.id === id)?.label ?? id;
}

export const contactSalesForm = {
  title: "Contact our team",
  emailLabel: "Work email",
  emailPlaceholder: "jane@studio.co",
  companyLabel: "Company",
  companyPlaceholder: "Studio or organization",
  topicLabel: "What can we help you with?",
  topicPlaceholder: "Select one",
  messageLabel: "Anything else?",
  messagePlaceholder: "Team size, timeline, or what you’re trying to solve",
  submitLabel: "Continue",
  successTitle: "Message received",
  successBody:
    "Thanks — we’ll reply from support@esi.design. If it’s urgent, email us directly.",
} as const;

export const contactSalesMarks = ["ECHO", "ORWRD", "INUM", "Enterprise"] as const;
