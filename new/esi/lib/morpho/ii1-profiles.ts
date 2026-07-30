/** Demo creators for II.I public surfaces (search, feed, profiles). */

export type Ii1DemoProfile = {
  handle: string;
  displayName: string;
  tagline: string;
  bio: string;
  avatarUrl: string;
  coverUrl: string;
};

export const II1_DEMO_PROFILES: Ii1DemoProfile[] = [
  {
    handle: "nanaabat",
    displayName: "Nana Aba Turkson",
    tagline: "MArch I · FDA · process in public",
    bio: "Architecture portfolio on II.I: flip the book, scrub the becoming.",
    avatarUrl: "/ii1/demo/avatar-archivist.png",
    coverUrl: "/ii1/portfolio/pages/page-04.jpg",
  },
  {
    handle: "archivist",
    displayName: "The Archivist",
    tagline: "Brutal form · silent material",
    bio: "Isolation as a form. Silence as material. Built to observe.",
    avatarUrl: "/ii1/demo/avatar-archivist.png",
    coverUrl: "/ii1/demo/hero-pavilion.png",
  },
  {
    handle: "ateliermora",
    displayName: "Atelier Mora",
    tagline: "Couture · Morphline · BTS",
    bio: "Dresses meet shoes on one public process line.",
    avatarUrl: "/product/fashion-merge/01-collection-dresses.png",
    coverUrl: "/ii1/demo/hero-atelier.png",
  },
  {
    handle: "neoworld",
    displayName: "Neo World",
    tagline: "Game worlds · scrub versions",
    bio: "Rewind v40 → v80 while keeping the line readable.",
    avatarUrl: "/product/game-world/03-v80-polished.png",
    coverUrl: "/product/game-world/01-rewind-v40.png",
  },
  {
    handle: "studioii",
    displayName: "Studio II.I",
    tagline: "Chapters · fork · rejoin",
    bio: "Story format process: Timorph in public.",
    avatarUrl: "/product/chapters/fork.png",
    coverUrl: "/product/chapters/rejoin-landscape.png",
  },
];

/** First 12 spreads from Turkson MArch FDA portfolio (rasterized for book flip). */
export const II1_PORTFOLIO_PAGES = [
  "/ii1/portfolio/pages/page-03.jpg",
  "/ii1/portfolio/pages/page-04.jpg",
  "/ii1/portfolio/pages/page-05.jpg",
  "/ii1/portfolio/pages/page-06.jpg",
  "/ii1/portfolio/pages/page-07.jpg",
  "/ii1/portfolio/pages/page-08.jpg",
  "/ii1/portfolio/pages/page-09.jpg",
  "/ii1/portfolio/pages/page-10.jpg",
  "/ii1/portfolio/pages/page-11.jpg",
  "/ii1/portfolio/pages/page-12.jpg",
  "/ii1/portfolio/pages/page-01.jpg",
  "/ii1/portfolio/pages/page-02.jpg",
] as const;
