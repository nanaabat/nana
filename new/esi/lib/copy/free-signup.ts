import { pricingTiers } from "@/lib/pricing/tiers";
import { TIME_MACHINE_BRAND } from "@/lib/copy/time-machine";

export const FREE_SIGNUP = {
  eyebrow: TIME_MACHINE_BRAND.eyebrow,
  title: "Begin your public Chronicle.",
  appleLead: {
    strong: "Free Plan.",
    soft: "Create an account and browse public work on /explore. Looking is free; acting is paid.",
  },
  lede:
    "Sign up once. Claim your @handle. Browse public work on /explore. No credit card. GOS, vaults, and collaboration are paid.",
  features: pricingTiers.free.features,
  ctaNote: "Google or email. Your account is created on first sign-in.",
  card: {
    kicker: "Free Plan",
    title: "Create your account",
    lede: "Account + /explore. Looking is free. Google or email, no credit card.",
    footnote:
      "Free Plan: account and /explore. No credit card. Want GOS? Get started on Individual GOS from pricing. Plans and features may change.",
  },
  welcome: {
    title: "Claim your handle",
    lede: "This is your public II.I: how other designers find and follow your work on Esi.",
    submit: "Setup done",
    eyebrow: "II.I",
    publicHost: "iii",
  },
  explore: {
    title: "Browse designers",
    lede: "Public work on /explore: looking is free. GOS, vaults, and collaboration are paid.",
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
