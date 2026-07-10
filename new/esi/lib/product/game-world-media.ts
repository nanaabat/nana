/**
 * Same-shot Sky Harbor development progression.
 * Camera locked; fidelity evolves: storyboard → CAD → scene → improved → final.
 */
export const GAME_WORLD_MEDIA = {
  posters: {
    /** Locked-shot pipeline */
    storyboard: "/product/game-world/prog-01-storyboard.png",
    cad: "/product/game-world/prog-02-cad.png",
    scene: "/product/game-world/prog-03-scene.png",
    improved: "/product/game-world/prog-04-improved.png",
    final: "/product/game-world/prog-05-final.png",
    /** Same final shot, alternate look (snow) for end compare */
    finalSnow: "/product/game-world/prog-05b-final-snow.png",
    /** Aliases used by compare / carousel */
    v40: "/product/game-world/prog-01-storyboard.png",
    scrub: "/product/game-world/prog-03-scene.png",
    v80: "/product/game-world/prog-05-final.png",
    leap: "/product/game-world/prog-05-final.png",
    compare: "/product/game-world/prog-05b-final-snow.png",
    screenV40: "/product/game-world/prog-05-final.png",
    screenV80: "/product/game-world/prog-05b-final-snow.png",
    screenSplit: "/product/game-world/prog-05b-final-snow.png",
  },
  /** Two polished finals of the same shot — different looks to choose between */
  finals: [
    {
      id: "summer",
      src: "/product/game-world/prog-05-final.png",
      label: "v80",
      stage: "Golden hour",
    },
    {
      id: "snow",
      src: "/product/game-world/prog-05b-final-snow.png",
      label: "v81",
      stage: "Snow pass",
    },
  ],
  /** Ordered scrub beats — same camera, rising fidelity */
  progression: [
    {
      id: "storyboard",
      src: "/product/game-world/prog-01-storyboard.png",
      label: "v12",
      stage: "Storyboard",
    },
    {
      id: "cad",
      src: "/product/game-world/prog-02-cad.png",
      label: "v28",
      stage: "CAD model",
    },
    {
      id: "scene",
      src: "/product/game-world/prog-03-scene.png",
      label: "v40",
      stage: "First scene",
    },
    {
      id: "improved",
      src: "/product/game-world/prog-04-improved.png",
      label: "v62",
      stage: "Improved shot",
    },
    {
      id: "final",
      src: "/product/game-world/prog-05-final.png",
      label: "v80",
      stage: "Final cinematic",
    },
  ],
  videos: {
    scrub: "/product/game-world/05-scrub-v40-to-v80.mp4",
    scrubMid: "/product/game-world/07-scrub-mid.mp4",
    compare: "/product/game-world/06-compare-wipe.mp4",
  },
} as const;
