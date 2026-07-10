/**
 * Higgsfield game-world time-machine story assets.
 * Scroll neo feature scrubs these clips in order.
 */
export const GAME_WORLD_MEDIA = {
  posters: {
    v40: "/product/game-world/01-rewind-v40.png",
    scrub: "/product/game-world/02-scrub-versions.png",
    v80: "/product/game-world/03-v80-polished.png",
    compare: "/product/game-world/04-compare-options.png",
  },
  videos: {
    /** Morph v40 → v80 as the timeline scrubs forward */
    scrub: "/product/game-world/05-scrub-v40-to-v80.mp4",
    /** Mid-timeline scrub alternate */
    scrubMid: "/product/game-world/07-scrub-mid.mp4",
    /** Split compare + Keep / Merge / Ship */
    compare: "/product/game-world/06-compare-wipe.mp4",
  },
} as const;
