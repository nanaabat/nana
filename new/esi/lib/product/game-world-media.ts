/**
 * Same-shot Sky Harbor development progression.
 * Camera locked; fidelity evolves: storyboard → CAD → scene → improved → final.
 *
 * Dark (iPad): warm golden-hour finals.
 * Light (laptop): purple-vibe set framed for the lavender screen.
 */

export type GameWorldBeat = {
  id: string;
  src: string;
  label: string;
  stage: string;
};

export type GameWorldFinal = {
  id: string;
  src: string;
  label: string;
  stage: string;
};

export type GameWorldMediaSet = {
  posters: {
    storyboard: string;
    cad: string;
    scene: string;
    improved: string;
    final: string;
    finalSnow: string;
    v40: string;
    scrub: string;
    v80: string;
    leap: string;
    compare: string;
    screenV40: string;
    screenV80: string;
    screenSplit: string;
  };
  finals: readonly GameWorldFinal[];
  progression: readonly GameWorldBeat[];
  videos: {
    scrub: string;
    scrubMid: string;
    compare: string;
  };
};

const VIDEOS = {
  scrub: "/product/game-world/05-scrub-v40-to-v80.mp4",
  scrubMid: "/product/game-world/07-scrub-mid.mp4",
  compare: "/product/game-world/06-compare-wipe.mp4",
} as const;

function buildSet(
  paths: {
    storyboard: string;
    cad: string;
    scene: string;
    improved: string;
    final: string;
    finalSnow: string;
  },
  finalStages: { warm: string; cold: string },
): GameWorldMediaSet {
  return {
    posters: {
      storyboard: paths.storyboard,
      cad: paths.cad,
      scene: paths.scene,
      improved: paths.improved,
      final: paths.final,
      finalSnow: paths.finalSnow,
      v40: paths.storyboard,
      scrub: paths.scene,
      v80: paths.final,
      leap: paths.final,
      compare: paths.finalSnow,
      screenV40: paths.final,
      screenV80: paths.finalSnow,
      screenSplit: paths.finalSnow,
    },
    finals: [
      {
        id: "summer",
        src: paths.final,
        label: "v80",
        stage: finalStages.warm,
      },
      {
        id: "snow",
        src: paths.finalSnow,
        label: "v81",
        stage: finalStages.cold,
      },
    ],
    progression: [
      {
        id: "storyboard",
        src: paths.storyboard,
        label: "v12",
        stage: "Storyboard",
      },
      {
        id: "cad",
        src: paths.cad,
        label: "v28",
        stage: "CAD model",
      },
      {
        id: "scene",
        src: paths.scene,
        label: "v40",
        stage: "First scene",
      },
      {
        id: "improved",
        src: paths.improved,
        label: "v62",
        stage: "Improved shot",
      },
      {
        id: "final",
        src: paths.final,
        label: "v80",
        stage: "Final cinematic",
      },
    ],
    videos: VIDEOS,
  };
}

/** Dark / iPad — warm golden-hour finals */
export const GAME_WORLD_MEDIA = buildSet(
  {
    storyboard: "/product/game-world/prog-01-storyboard.png",
    cad: "/product/game-world/prog-02-cad.png",
    scene: "/product/game-world/prog-03-scene.png",
    improved: "/product/game-world/prog-04-improved.png",
    final: "/product/game-world/prog-05-final.png",
    finalSnow: "/product/game-world/prog-05b-final-snow.png",
  },
  { warm: "Golden hour", cold: "Snow pass" },
);

/** Light / laptop — purple-vibe set for the lavender screen */
export const GAME_WORLD_MEDIA_LIGHT = buildSet(
  {
    storyboard: "/product/game-world/light-01-storyboard.png",
    cad: "/product/game-world/light-02-cad.png",
    scene: "/product/game-world/light-03-scene.png",
    improved: "/product/game-world/light-04-improved.png",
    final: "/product/game-world/light-05-final.png",
    finalSnow: "/product/game-world/light-05b-snow.png",
  },
  { warm: "Purple hour", cold: "Snow pass" },
);

export function getGameWorldMedia(theme: "light" | "dark"): GameWorldMediaSet {
  return theme === "light" ? GAME_WORLD_MEDIA_LIGHT : GAME_WORLD_MEDIA;
}
