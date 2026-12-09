export const DOUD_CLIPS = {
  blender: {
    src: "/doud-clips/doud-blender-sketch.mp4",
    poster: "/doud-clips/doud-blender-sketch.png",
    label: "Doud looks at the model and suggests a change.",
  },
  freecad: {
    src: "/doud-clips/doud-freecad-sketch.mp4",
    poster: "/doud-clips/doud-freecad-sketch.jpg",
    /** Same FreeCAD frame. Plain is the model. With Doud adds the mascot and the line. */
    plain: "/doud-clips/doud-freecad-chair-plain.png",
    withDoud: "/doud-clips/doud-freecad-chair.png",
    label: "A suggested line on the chair in FreeCAD.",
  },
  hey: {
    src: "/doud-clips/doud-hey-doud-freecad.mp4",
    poster: "/doud-clips/doud-hey-doud-freecad.png",
    label: "Hey Doud.",
  },
  /** Old way on the compare monitor. The chair still stays on freecad.plain. */
  oldWay: {
    src: "/doud-clips/old-way.mp4",
    poster: "/doud-clips/old-way.png",
    label: "Old way",
  },
  /** Homepage compare monitor. Hey Doud stays on the shorter FreeCAD clip. */
  fullFreecad: {
    src: "/doud-clips/full-freecad.mp4",
    poster: "/doud-clips/full-freecad.png",
    label: "Doud in FreeCAD.",
  },
  /** Homepage monitor above Your making buddy. Sneak Peek stays on the sketch. */
  fullBlender: {
    src: "/doud-clips/full-blender.mp4",
    poster: "/doud-clips/full-blender.png",
    label: "Doud in Blender.",
  },
  /** Doud thinks with you. The lamp clip. fullBlender stays for other surfaces. */
  thinksWithYou: {
    src: "/doud-clips/thinks-with-you-lamp.mp4",
    poster: "/doud-clips/thinks-with-you-lamp.png",
    label: "Doud thinks with you.",
  },
  /** Card clip. Homepage Hey Doud stays on the FreeCAD recording. */
  heyBlender: {
    src: "/doud-clips/doud-hey-doud-blender.mp4",
    poster: "/doud-clips/doud-hey-doud-blender.png",
    label: "Hey Doud.",
  },
  /** Inkscape, then Build it, then Blender. Kept so a card can play it without changing Hey Doud. */
  build: {
    src: "/doud-clips/doud-hey-doud-build-it.mp4",
    poster: "/doud-clips/doud-hey-doud-build-it.jpg",
    label: "Hey Doud.",
  },
  inside: {
    src: "/doud-clips/possible-1-inside-apps.mp4",
    poster: "/doud-clips/possible-1-inside-apps.png",
    label: "Inside your apps",
  },
  /** FreeCAD .ooo memory panel. */
  versions: {
    src: "/doud-clips/possible-2-ooo-versions.mp4",
    poster: "/doud-clips/possible-2-ooo-versions.png",
    label: "Every version, kept",
  },
  memory: {
    src: "/doud-clips/possible-3-one-memory.mp4",
    poster: "/doud-clips/possible-3-one-memory.png",
    label: "One memory, every app",
  },
  decide: {
    src: "/doud-clips/possible-4-you-decide.mp4",
    poster: "/doud-clips/possible-4-you-decide.png",
    label: "You decide",
  },
  /** The badge is burned into the recording. */
  rightPeople: {
    src: "/doud-clips/possible-5-right-people.mp4",
    poster: "/doud-clips/possible-5-right-people.png",
    label: "The right people",
  },
  inkscape: {
    src: "/doud-clips/doud-inkscape-sketch.mp4",
    poster: "/doud-clips/doud-inkscape-sketch.jpg",
    label: "Talk through the chair, and Doud draws options on it.",
  },
  /** Mascot animation. Art beside the work, not a recording of an app. */
  mascot: {
    src: "/doud-clips/doud-mascot-pearl-matte.mp4",
    poster: "/doud-clips/mascot.jpg",
    label: "Doud.",
  },
  fits: {
    src: "/doud-clips/doud-pearl-matte-backdrop.mp4",
    poster: "/doud-clips/doud-pearl-matte-backdrop.png",
    label: "Doud.",
  },
} as const;
