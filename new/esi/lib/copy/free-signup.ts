import { pricingTiers } from "@/lib/pricing/tiers";
import { TIME_MACHINE_BRAND } from "@/lib/copy/time-machine";

export const FREE_SIGNUP = {
  eyebrow: TIME_MACHINE_BRAND.eyebrow,
  title: "Begin your public Chronicle.",
  appleLead: {
    strong: "Free Plan.",
    soft: "Create an account, browse /explore, and post photos or video on II.I. CAD posts and other acting are paid.",
  },
  lede:
    "Sign up once. Pick your @username. Browse public work on /explore and post photos or video on II.I. No credit card. CAD, GOS, vaults, and collaboration are paid.",
  features: pricingTiers.free.features,
  ctaNote: "Google or email + password. Your account is created on first sign-in.",
  card: {
    kicker: "Free Plan",
    title: "Create your account",
    lede: "Account, /explore, and II.I photo/video posts. Google or email + password, no credit card.",
    footnote:
      "Free Plan: account, /explore, and II.I photo/video posts. No credit card. CAD, GOS, and other acting are paid. Plans and features may change.",
  },
  welcome: {
    title: "Pick your username",
    lede: "Your public II.I name: how people Find, Follow, and walk into your process. Then add first name, last name, and birthday.",
    submit: "Enter II.I",
    eyebrow: "II.I",
    publicHost: "iii",
  },
  explore: {
    title: "Browse designers",
    lede: "Public work on /explore: looking and II.I photo/video posts are free. CAD, GOS, vaults, and collaboration are paid.",
  },
} as const;

export const RESERVED_PROFILE_HANDLES = new Set([
  "aba",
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
  "esi",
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
