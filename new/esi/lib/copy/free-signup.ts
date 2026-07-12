import { pricingTiers } from "@/lib/pricing/tiers";
import { TIME_MACHINE_BRAND } from "@/lib/copy/time-machine";

export const FREE_SIGNUP = {
  eyebrow: TIME_MACHINE_BRAND.eyebrow,
  title: "Begin your public Chronicle.",
  appleLead: {
    strong: "Free plan.",
    soft: "A portfolio the world can browse: every public vault, every moment, one timeline.",
  },
  lede:
    "Sign up once. Claim your @handle. Share work, browse other designers, and message on Esi. No credit card.",
  features: pricingTiers.free.features,
  ctaNote: "Google or email. Your account is created on first sign-in.",
  card: {
    kicker: "Free plan",
    title: "Create your account",
    lede: "Public Chronicle & portfolio. Google or email, no credit card.",
    footnote:
      "Free plan: public Chronicle & portfolio. No credit card. Want more? Join the beta program or compare plans below. Plans and features may change.",
  },
  welcome: {
    title: "Claim your handle",
    lede: "This is your public II.I: how other designers find and follow your work on Esi.",
    submit: "Open my portfolio",
    eyebrow: "II.I",
    publicHost: "iii",
  },
  explore: {
    title: "Browse designers",
    lede: "Public portfolios on Esi: vaults, moments, and timelines shared by the community.",
  },
} as const;

export const RESERVED_PROFILE_HANDLES = new Set([
  "admin",
  "api",
  "app",
  "auth",
  "beta",
  "billing",
  "changelog",
  "dashboard",
  "demo",
  "docs",
  "explore",
  "iii",
  "join",
  "legal",
  "login",
  "pricing",
  "projects",
  "settings",
  "signup",
  "studio",
  "team-chat",
  "user",
  "welcome",
  "you",
]);
