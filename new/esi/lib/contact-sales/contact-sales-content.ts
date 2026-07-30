export const CONTACT_SALES_PATH = "/contact-sales";

export const contactSalesHero = {
  line: "Design memory for the whole organization",
  body: "Enterprise is built around a shared Chronicle for the organization. SSO, roles, and human support are available to discuss when the org needs more than self-serve.",
} as const;

export const contactSalesProof = {
  quote:
    "When a studio becomes an organization, memory should travel with it. Bring campuses onto one line without asking people to change how they create.",
  attribution: "Esi Enterprise",
  storyHref: "/enterprise",
  storyLabel: "Read the Enterprise story",
} as const;

export const contactSalesTopics = [
  { id: "enterprise", label: "Enterprise / org Chronicle" },
  { id: "security", label: "Security review / DPA" },
  { id: "licensing", label: "Volume licensing" },
  { id: "pilot", label: "Studio pilot / Teams invite" },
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
    "Thanks. Check your work email for confirmation and open times to book a call.",
} as const;

export const contactSalesMarks = ["ECHO", "ORWRD", "INUM", "MIST"] as const;
