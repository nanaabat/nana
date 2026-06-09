export type SiteFooterLink = {
  label: string;
  href: string;
};

export type SiteFooterSection = {
  title: string;
  links: readonly SiteFooterLink[];
};

export type SiteFooterTrack = {
  sections: readonly SiteFooterSection[];
};

export type SiteFooterVariant = "login" | "landing";

const sharedTracks = {
  product: {
    title: "Product",
    links: [
      { label: "Esi", href: "/" },
      { label: "Free plan", href: "#pricing" },
      { label: "Plus plan", href: "#pricing" },
      { label: "Pro plan", href: "#pricing" },
      { label: "Pricing", href: "#pricing" },
      { label: "Desktop app", href: "/download/desktop" },
    ],
  },
  features: {
    title: "Features",
    links: [
      { label: "Version timeline", href: "/#workspace" },
      { label: "Branch & merge", href: "/#story-memory" },
      { label: "Live collaborate", href: "/#story-memory" },
      { label: "Restore any moment", href: "/#workspace" },
      { label: "Desktop sync", href: "/#desktop" },
      { label: "Supported formats", href: "/#workspace" },
    ],
  },
  plans: {
    title: "Plans",
    links: [
      { label: "Free", href: "#pricing" },
      { label: "Plus", href: "#pricing" },
      { label: "Pro", href: "#pricing" },
    ],
  },
  solutions: {
    title: "Solutions",
    links: [
      { label: "Architecture & buildings", href: "/#story-memory" },
      { label: "Industrial design", href: "/#story-memory" },
      { label: "Automotive surfacing", href: "/#story-memory" },
      { label: "Live file collaboration", href: "/#story-memory" },
      { label: "CAD version control", href: "/#workspace" },
      { label: "Studio vaults", href: "#pricing" },
    ],
  },
  platform: {
    title: "Esi Platform",
    links: [
      { label: "Web workspace", href: "/login" },
      { label: "Esi Desktop", href: "/download/desktop" },
      { label: "Pair a folder", href: "/#desktop" },
      { label: "Windows app", href: "/download/desktop" },
      { label: "Log in", href: "/login" },
    ],
  },
  resources: {
    title: "Resources",
    links: [
      { label: "Flow", href: "/#story-memory" },
      { label: "FAQ", href: "#faq" },
      { label: "Begin", href: "/login" },
      { label: "Legal hub", href: "/legal" },
    ],
  },
  company: {
    title: "Company",
    links: [
      { label: "Powered by aba", href: "/" },
      { label: "Product roadmap", href: "/#story-memory" },
      { label: "Desktop release", href: "/download/desktop" },
      { label: "Supported apps", href: "/#desktop" },
    ],
  },
  help: {
    title: "Help and security",
    links: [
      { label: "Availability", href: "/login" },
      { label: "Desktop download", href: "/download/desktop" },
      { label: "Support", href: "/legal" },
    ],
  },
  legal: {
    title: "Terms and policies",
    links: [
      { label: "Privacy policy", href: "/legal/privacy" },
      { label: "Terms of service", href: "/legal/terms" },
      { label: "Installer agreement", href: "/legal/installer-agreement" },
      { label: "Usage limits", href: "#pricing" },
    ],
  },
} as const;

function withVariant(links: readonly SiteFooterLink[], variant: SiteFooterVariant): SiteFooterLink[] {
  if (variant === "landing") return [...links];

  return links.map((link) => {
    if (link.label === "Log in") return { ...link, href: "#esi-login-heading" };
    if (link.label === "Begin") return { ...link, href: "#esi-login-heading" };
    return { ...link };
  });
}

function section(
  block: (typeof sharedTracks)[keyof typeof sharedTracks],
  variant: SiteFooterVariant,
): SiteFooterSection {
  return {
    title: block.title,
    links: withVariant(block.links, variant),
  };
}

export function getEsiSiteFooterTracks(variant: SiteFooterVariant = "login"): SiteFooterTrack[] {
  return [
    {
      sections: [
        section(sharedTracks.product, variant),
        section(sharedTracks.features, variant),
        section(sharedTracks.plans, variant),
      ],
    },
    {
      sections: [
        section(sharedTracks.solutions, variant),
        section(sharedTracks.platform, variant),
      ],
    },
    {
      sections: [
        section(sharedTracks.resources, variant),
        section(sharedTracks.company, variant),
      ],
    },
    {
      sections: [
        section(sharedTracks.help, variant),
        section(sharedTracks.legal, variant),
      ],
    },
  ];
}

export const esiSiteFooter = {
  poweredBy: "aba",
  copyright: "© 2026 aba",
} as const;
