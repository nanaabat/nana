/**
 * Landing keep strings short; time-machine feel lives in `LandingTimeSpine` + layout.
 */
import type { TimeSpineMoment } from "@/components/landing-aba/LandingTimeSpine";
import { ESI_TAGLINE } from "@/lib/copy/brand";
import { TIME_MACHINE_LANDING } from "@/lib/copy/time-machine";

export const landing = {
  meta: {
    headlineLines: ["Time machine", "Scrub backward. Commit forward."] as const,
    /** One breath; hero hides if empty */
    subtitle: ESI_TAGLINE.full,
  },

  /**
   * Homepage hero sits on the time machine.
   * brandLine / helloLead stay for other surfaces. The homepage must not render them.
   */
  hero: {
    brandLine: "ESI II.I",
    /** Greeting + roman version. The comma keeps the rhythm: hello, addressed to this era. */
    helloLead: "hello,",
    helloVersion: "II.I",
    cta: "Begin",
    ctaSignedIn: "Open",
    /** First screen: two-line promise, then [for doud] and [for douds]. */
    memoryLine: "You create",
    memorySoft: "Doud remembers.",
    memoryLede:
      "Every change. Every direction. Every point worth returning to, carried with you as your work evolves",
    forDoud: "for doud",
    forDouds: "for douds",
    /** Dark landing only. Light keeps the two-line promise above. */
    darkLine: "DOUD. A rewind button for physical creation",
    remembers:
      "Doud remembers what came before, keeps track of what changes, and helps you move forward without losing the path that got you there.",
  },

  timeMachine: TIME_MACHINE_LANDING,

  /** Workspace band interactive spindle demo. */
  timeMachineDemo: {
    eyebrow: "Chronicle",
    title: ESI_TAGLINE.heading,
    lede: "Scrub the spindle. Watch the project evolve save by save. Branch, merge, or jump back to any checkpoint.",
    scrubLabel: "Scrub the Chronicle",
  },

  /** Vertical spine past → now → hint of future */
  timeSpineMoments: [
    { time: "Mon 09:14", title: "Massing study", lane: "model", kind: "past" },
    { time: "Tue 14:22", title: "Drawing set sync", lane: "drawings", kind: "past" },
    { time: "Now", title: "Board export · 4 previews", lane: "presentation", kind: "now" },
    { time: "Next", title: "Restore or branch from any node", lane: "…", kind: "future" },
  ] satisfies readonly TimeSpineMoment[],

  heroLive: {
    vault: "Plimpton 2026",
    lane: "model",
    pulse: "kits.dwg · 8 files · 4s",
  },

  desktop: {
    title: "On disk, on the web",
    line: "Pair a folder once. Commit from Desk. Your Chronicle updates as sync completes.",
  },

  /** Three beats title + hint only */
  pillars: [
    { title: "Track", hint: "Meaningful saves, captured on the timeline." },
    { title: "Together", hint: "One shared file. Teammate edits can land on the same line you scrub." },
    { title: "Evolve", hint: "Return to a saved moment without losing direction." },
  ] as const,

  filesLabel: "Formats",

  roadmapPhasesShort: [
    { label: "Now", line: "Web + desktop · pair · commit · sync" },
    { label: "Next", line: "Faster previews · shortcuts" },
    { label: "Later", line: "Teams · branch · review" },
  ] as const,

  showcaseTitle: "Workspace",

  /** Sidebar strip labels for `LandingUiMockup` (decorative only). */
  uiMock: {
    sidebarNav: ["Timeline", "Projects", "Versions", "Tags", "Collections", "Settings"] as const,
  },

  integrations: {
    apps: ["Rhino", "Illustrator", "InDesign", "SketchUp", "AutoCAD"],
  },

  closing: "Time, on your side.",

  /** One line before changelog try + design timeline, without saying "time travel" */
  timeTravelInvite: {
    headline: "Try time design travelling.",
    cta: "Here",
    ctaSignedIn: "Open",
  },

  changelog: {
    title: "Changelog",
    lede: "Features on the timeline: what each one does and how to use it.",
    more: "See all features on the timeline",
  },

  timeTravel: {
    title: "Time travel through thoughts.",
    lede: "Notes from the team: what we're building, why it matters, and how you can shape it.",
    more: "See what the team is building",
  },

  joinTeam: {
    line: "Esi is building the future of the physical-digital world, one timeline from studio to screen.",
    cta: "Join us",
    contactName: "Esi",
  },
} as const;

export const supportedFiles = [
  ".3dm",
  ".dwg",
  ".dxf",
  ".ai",
  ".psd",
  ".indd",
  ".pdf",
  ".png",
  ".svg",
] as const;
