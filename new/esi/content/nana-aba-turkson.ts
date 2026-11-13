/**
 * Words for https://nanaabaturkson.com
 *
 * Jesse edits this file when the words change.
 * Add a real line under achieved, done, or thoughts.
 * An empty list shows that section's empty state.
 * Do not put invented achievements, jobs, or thoughts here.
 */

export type NanaAbaTurksonItem = {
  /** The line Jesse wrote. */
  text: string;
  /** Optional longer note under the line. */
  note?: string;
};

export type NanaAbaTurksonSection = {
  id: "achieved" | "done" | "thoughts";
  title: string;
  /** Shown when items is empty. */
  empty: string;
  items: NanaAbaTurksonItem[];
};

export const nanaAbaTurkson: {
  name: string;
  description: string;
  intro: string;
  sections: NanaAbaTurksonSection[];
} = {
  name: "Nana Aba Turkson",
  description: "A personal page for Nana Aba Turkson.",
  intro: "Things achieved, things done, and thoughts. Only what has been written down.",
  sections: [
    {
      id: "achieved",
      title: "Achieved",
      empty: "No achievements are written here yet.",
      items: [],
    },
    {
      id: "done",
      title: "Done",
      empty: "Nothing done is written here yet.",
      items: [],
    },
    {
      id: "thoughts",
      title: "Thoughts",
      empty: "No thoughts are written here yet.",
      items: [],
    },
  ],
};
