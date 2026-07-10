/**
 * Morpho product language — the creator app (person + design + process).
 * Canonical definitions; see also docs/morpho-vocabulary.md.
 *
 * Esi = design time machine (desk, vault, Chronicle).
 * Morpho = public creator world built on that memory.
 */

export const MORPHO_BRAND = {
  app: "Morpho",
  tagline: "Person. Design. Process.",
  lede: "The world of creators — see the person behind the work, and travel through how it became.",
} as const;

export type MorphoActivityId =
  | "morphron"
  | "morphosis"
  | "morphback"
  | "morphreel"
  | "morphline"
  | "morphe"
  | "timorph";

export type MorphoActivity = {
  id: MorphoActivityId;
  name: string;
  /** Short role in the product */
  role: string;
  /** What the user does */
  action: string;
  /** Everyday speech examples */
  speech: readonly string[];
};

/** Activities inside Morpho (not alternate product names). */
export const MORPHO_ACTIVITIES: readonly MorphoActivity[] = [
  {
    id: "morphron",
    name: "Morphron",
    role: "Person + process as one scrubbable becoming-line.",
    action: "Open someone’s Morphron; scrub through who they were while they made it.",
    speech: ["Scrub their Morphron.", "Morphron that day."],
  },
  {
    id: "morphosis",
    name: "Morphosis",
    role: "The becoming itself — start → now (good, bad, obvious).",
    action: "Watch how something turned into what it is.",
    speech: ["Watch the morphosis."],
  },
  {
    id: "morphback",
    name: "Morphback",
    role: "Jump to an earlier moment in the process.",
    action: "Travel back to a week, a save, a mood.",
    speech: ["Morph back to week 2."],
  },
  {
    id: "morphreel",
    name: "Morphreel",
    role: "A short process story — you + the work, in order.",
    action: "Capture and drop a reel of the journey.",
    speech: ["Drop a Morphreel."],
  },
  {
    id: "morphline",
    name: "Morphline",
    role: "The long path of one project (or one person) across time.",
    action: "Walk the line from first spark to now.",
    speech: ["Walk their Morphline."],
  },
  {
    id: "morphe",
    name: "Morphe",
    role: "The form at a point in time — the design as it was then.",
    action: "Land on a specific shape or version of the work.",
    speech: ["That’s the morphe from Paris."],
  },
  {
    id: "timorph",
    name: "Timorph",
    role: "The capture act — stamp you + this moment into Morpho.",
    action: "Phone action: take the pic or video as you go.",
    speech: ["Timorph it."],
  },
] as const;

export const MORPHO_ACTIVITY_BY_ID: Record<MorphoActivityId, MorphoActivity> =
  Object.fromEntries(MORPHO_ACTIVITIES.map((a) => [a.id, a])) as Record<
    MorphoActivityId,
    MorphoActivity
  >;

/** How terms nest — Morpho contains Morphron; Timorph feeds the line. */
export const MORPHO_NESTING = {
  app: "Morpho",
  contains: "Morphron",
  morphronContains: ["Morphline", "Morphreel"] as const,
  morphlineContains: ["Morphosis", "Morphe", "Morphback"] as const,
  capture: "Timorph",
} as const;

/** Locked distinctions so copy and UI don’t blur terms. */
export const MORPHO_DISTINCTIONS = [
  {
    a: "Morphron",
    b: "Morphline",
    rule: "Morphron is the person through time; Morphline is the project through time.",
  },
  {
    a: "Morphreel",
    b: "Morphosis",
    rule: "Morphreel is a posted story; Morphosis is the experience of watching change.",
  },
  {
    a: "Timorph",
    b: "Morphback",
    rule: "Timorph adds a moment; Morphback returns to one.",
  },
  {
    a: "Morphe",
    b: "Morphosis",
    rule: "Morphe is the thing at a point; Morphosis is the whole becoming.",
  },
] as const;

/** Product grammar — verb → job. */
export const MORPHO_GRAMMAR = {
  Timorph: "capture",
  Morphreel: "share a slice",
  Morphline: "follow a project",
  Morphron: "follow a person through their work",
  Morphback: "time travel",
  Morphe: "land on a form",
  Morphosis: "feel the becoming",
} as const;

/** Relationship to Esi / OOO (studio memory stack). */
export const MORPHO_AND_ESI = {
  esi: "Esi — design time machine (desk, vault, Chronicle).",
  morpho: "Morpho — public creator world: person + design + process.",
  ii1: "II.I — free public feed surfaces (/explore + /u/[handle]) for finished work + process lanes.",
  bridge:
    "Vault memory and Chronicle power the process; II.I is how the world meets the person behind it.",
} as const;
