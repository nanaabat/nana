/**
 * The Drive file is one Doud loop on a black field.
 * These clips are that loop with the field removed: forward, reversed,
 * a short laugh wobble, and a slower hold.
 */
export const DOUD_FILM = {
  forward: "/doud-film/forward.webp",
  rewind: "/doud-film/rewind.webp",
  laugh: "/doud-film/laugh.webp",
  slow: "/doud-film/slow.webp",
  poster: "/doud-film/poster.png",
} as const;

export type DoudFilmId = "forward" | "rewind" | "laugh" | "slow";

export const DOUD_FILM_WORLD: readonly { id: DoudFilmId; label: string }[] = [
  { id: "rewind", label: "Rewind" },
  { id: "forward", label: "Fast forward" },
  { id: "laugh", label: "Laugh" },
  { id: "slow", label: "Hold" },
];
