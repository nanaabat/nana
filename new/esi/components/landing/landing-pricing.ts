/**
 * Landing pricing — mirrors lib/constants/plans.ts; marketing copy lives here.
 */
import { planLabels, planLimits, planPrices } from "@/lib/constants/plans";
import type { PlanSlug } from "@/types/user";

export type LandingPlanSlug = PlanSlug;

function formatMb(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return mb >= 1024 ? `${mb / 1024} GB` : `${mb} MB`;
}

export const landingPricing = {
  title: "Explore plans",
  intro: "Start free. Upgrade when your vault needs more depth.",
  disclaimer:
    "*Usage limits apply. Prices shown do not include applicable tax. Plans and limits may change.",
  ctaLabel: "Begin with Esi",
  commitment: "No commitment · Cancel anytime",

  plans: [
    {
      slug: "free" as const,
      name: planLabels.free,
      tagline: "Try Esi",
      price: planPrices.free,
      priceSub: "Free for everyone",
      icon: "vault" as const,
      features: [
        "Web workspace & version timeline",
        "Desktop app — pair a project folder",
        "Every save captured automatically",
        "Restore any moment on the timeline",
        `${planLimits.free.projects} projects · ${planLimits.free.statesPerProject} versions each`,
        `${formatMb(planLimits.free.maxFileSizeBytes)} max per file`,
        "Rhino, Illustrator, AutoCAD & more",
      ],
    },
    {
      slug: "plus" as const,
      name: planLabels.plus,
      tagline: "For everyday design work",
      price: planPrices.plus,
      priceSub: "Per month · billed monthly",
      icon: "layers" as const,
      includesLabel: "Everything in Free, plus:",
      features: [
        `${planLimits.plus.statesPerProject} versions per project`,
        `${formatMb(planLimits.plus.maxFileSizeBytes)} max per file`,
        "Deeper history for active projects",
        "Branch, compare & merge workflows",
        "Collaborate on the same file live",
        "Priority sync on desktop",
      ],
    },
    {
      slug: "pro" as const,
      name: planLabels.pro,
      tagline: "For studios & power users",
      price: planPrices.pro,
      priceSub: "Per month · billed monthly",
      icon: "machine" as const,
      includesLabel: "Everything in Plus, plus:",
      features: [
        `${planLimits.pro.projects} projects`,
        `${planLimits.pro.statesPerProject.toLocaleString()} versions per project`,
        `${formatMb(planLimits.pro.maxFileSizeBytes)} max per file`,
        "Studio-scale vaults & long-running work",
        "Highest restore & export limits",
        "Early access to team features",
      ],
    },
  ] satisfies ReadonlyArray<{
    slug: LandingPlanSlug;
    name: string;
    tagline: string;
    price: string;
    priceSub: string;
    icon: "vault" | "layers" | "machine";
    includesLabel?: string;
    features: readonly string[];
  }>,

  faq: [
    {
      id: "what-is-esi",
      question: "What is Esi and how does it work?",
      answer:
        "Esi is a design time machine. Pair a project folder on web or desktop and every save becomes a version on your timeline — scrub backward, branch, compare, merge, or restore without losing direction.",
    },
    {
      id: "what-for",
      question: "What should I use Esi for?",
      answer:
        "Any creative work that evolves over time: architecture, industrial design, automotive surfacing, robotics, animation, and more. If you iterate in Rhino, Illustrator, AutoCAD, SketchUp, or similar tools, Esi keeps every moment.",
    },
    {
      id: "cost",
      question: "How much does it cost to use?",
      answer:
        "Free is $0 with core timeline, restore, and desktop pairing. Plus is $33.33/month for deeper history and larger files. Pro is $111.11/month for studio-scale vaults. Upgrade anytime from your account.",
    },
    {
      id: "desktop-free",
      question: "Can I use the desktop app on Free?",
      answer:
        "Yes. Download Esi Desktop, sign in with the same account, pair a project folder once, and commits sync to your web timeline — on every plan.",
    },
    {
      id: "formats",
      question: "What file formats are supported?",
      answer:
        ".3dm, .dwg, .dxf, .ai, .psd, .indd, .pdf, .png, .svg, and more. Esi tracks the files in your paired project — not just one format.",
    },
    {
      id: "teams",
      question: "Do you offer team or enterprise plans?",
      answer:
        "Team billing and shared vaults are on the roadmap. Pro is built for studios today; reach out if you need volume licensing before team plans launch.",
    },
  ] as const,
} as const;
