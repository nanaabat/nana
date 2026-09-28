export const DOUD_CAMPUS_TAB_TITLE = "Hey, doud";

export const DOUD_CAMPUS_WELCOME_HEADLINE = "Hey, doud.";

export const DOUD_CAMPUS_WELCOME_PHONETIC = "/duːd/ · noun";

export const DOUD_CAMPUS_WELCOME_MEANING = "someone who makes something possible.";

export const DOUD_CAMPUS_WELCOME_IN = "You're in.";

export const DOUD_CAMPUS_WELCOME_BODY =
  "For the next three months, you'll be making alongside a small group of people who are figuring things out, trying things, breaking things, and making them real.";

export const DOUD_CAMPUS_WELCOME_GOT_YOU = "Doud's got you.";

export const DOUD_CAMPUS_WELCOME_SUNDAY_EYEBROW = "01 · SUNDAY";

export const DOUD_CAMPUS_WELCOME_SUNDAY_TITLE = "Meet your people.";

export const DOUD_CAMPUS_WELCOME_SUNDAY_BODY = "On Sunday, your Doud space opens.";

export const DOUD_CAMPUS_WELCOME_SUNDAY_OPENS = ["your group", "your time", "your room"] as const;

export const DOUD_CAMPUS_WELCOME_SUNDAY_LINK =
  "And the link to meet everyone for the first time.";

export const DOUD_CAMPUS_WELCOME_SUNDAY_CTA = "See you Sunday";

export const DOUD_CAMPUS_WELCOME_MONTHS_EYEBROW = "02 · THE NEXT 3 MONTHS";

export const DOUD_CAMPUS_WELCOME_MONTHS_TITLE = "Make. Pause. Come back. Keep going.";

export const DOUD_CAMPUS_WELCOME_CHAIN_EYEBROW = "03 · YOUR DOUD CHAIN";

export const DOUD_CAMPUS_WELCOME_CHAIN_TITLE = "Nobody makes alone.";

export const DOUD_CAMPUS_WELCOME_CHAIN_BODY =
  "Your chain is the small group you move through these three months with.";

export const DOUD_CAMPUS_WELCOME_CHAIN_LINES = [
  "Ask things.",
  "Share unfinished things.",
  "Show the weird version.",
  "Help someone get unstuck.",
] as const;

export const DOUD_CAMPUS_WELCOME_CHAIN_CTA = "Meet your chain";

export const DOUD_CAMPUS_WELCOME_CLOSE_LEAD = "Three months.";

export const DOUD_CAMPUS_WELCOME_CLOSE_LINE = "Make something possible.";

export const DOUD_CAMPUS_WELCOME_MARK = "DO U.";

export type DoudCampusWelcomeMoment = {
  id: string;
  when: string;
  title: string;
  detail: string;
  /** Week detail that is not on screen. Tooltips and screen readers still get it. */
  dateLabel: string;
};

export const DOUD_CAMPUS_WELCOME_MOMENTS: readonly DoudCampusWelcomeMoment[] = [
  {
    id: "now",
    when: "NOW",
    title: "You begin.",
    detail: "",
    dateLabel: "",
  },
  {
    id: "oct-12",
    when: "OCT 12",
    title: "Fall break.",
    detail: "Go disappear for a minute.",
    dateLabel: "Week of October 12, 2026.",
  },
  {
    id: "nov-23",
    when: "NOV 23",
    title: "Thanksgiving break.",
    detail: "Eat something good.",
    dateLabel: "Week of November 23, 2026.",
  },
  {
    id: "dec-7",
    when: "DEC 7",
    title: "One last stretch.",
    detail: "",
    dateLabel: "December break begins after the second week of December, week of December 7, 2026.",
  },
  {
    id: "then",
    when: "THEN",
    title: "Look at what you made.",
    detail: "",
    dateLabel: "",
  },
];
