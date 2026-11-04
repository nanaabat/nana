export const CONTACT_SALES_PATH = "/contact-sales";

export const contactSalesHero = {
  line: "Write to the time machine.",
  body: "A note is enough. Tell us what you are making, and we will write back.",
} as const;

export const contactSalesProof = {
  quote:
    "When a studio becomes an organization, memory should travel with it. Bring campuses onto one line without asking people to change how they create.",
  attribution: "Esi Enterprise",
  storyHref: "/enterprise",
  storyLabel: "Read the Enterprise story",
} as const;

export const contactSalesTopics = [
  { id: "enterprise", label: "A project" },
  { id: "security", label: "A private question" },
  { id: "licensing", label: "Working together" },
  { id: "pilot", label: "A time to talk" },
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
  title: "Send a note",
  emailLabel: "Email",
  emailPlaceholder: "you@studio.com",
  companyLabel: "Studio",
  companyPlaceholder: "Optional",
  topicLabel: "What is this about?",
  topicPlaceholder: "Select one",
  messageLabel: "Note",
  messagePlaceholder: "What are you making?",
  submitLabel: "Send",
  successTitle: "We have it.",
  successBody: "We will write back.",
} as const;

export const contactSalesMarks = ["ECHO", "ORWRD", "INUM", "MIST"] as const;
