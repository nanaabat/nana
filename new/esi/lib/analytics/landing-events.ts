/** Allowlisted landing analytics event names (client + server must match). */
export const LANDING_ANALYTICS_EVENTS = [
  "page.view",
  "session.start",
  "section.view",
  "section.dwell",
  "scroll.depth",
  "cta.click",
  "nav.click",
  "chapter.enter",
  "closer.bubble.open",
  "theme.detected",
  "outbound.click",
  "session.end",
] as const;

export type LandingAnalyticsEventName = (typeof LANDING_ANALYTICS_EVENTS)[number];

export const LANDING_ANALYTICS_EVENT_SET = new Set<string>(LANDING_ANALYTICS_EVENTS);

/** Sections tracked via IntersectionObserver on the landing page. */
export const LANDING_TRACK_SECTIONS = [
  { id: "hero", selector: ".esi-landing__hero" },
  { id: "scroll-story", selector: ".esi-scroll-story" },
  { id: "story-flow", selector: "#story-flow" },
  { id: "chapters", selector: ".esi-landing__stories-track, .esi-landing__stories-unified" },
  { id: "story-inherit", selector: "#story-inherit" },
  { id: "story-rejoin", selector: "#story-rejoin" },
  { id: "story-fork", selector: "#story-fork" },
  { id: "neo-compare", selector: "#neo-compare" },
  { id: "closer", selector: "#closer" },
  { id: "workspace", selector: "#workspace" },
  { id: "desktop", selector: "#desktop" },
  { id: "begin", selector: "#begin" },
  { id: "changelog", selector: "#changelog" },
  { id: "join", selector: "#join" },
  { id: "time-travel", selector: "#time-travel" },
] as const;

export type LandingSectionId = (typeof LANDING_TRACK_SECTIONS)[number]["id"];
