export type SiteFooterLink = {
  label: string;
  href: string;
};

export type SiteFooterColumn = {
  title: string;
  links: readonly SiteFooterLink[];
};

export const esiSiteFooter = {
  poweredBy: "aba",
  copyright: "© 2026 aba",

  columns: [
    {
      title: "Product",
      links: [
        { label: "Esi", href: "/" },
        { label: "Free plan", href: "#pricing" },
        { label: "Plus plan", href: "#pricing" },
        { label: "Pro plan", href: "#pricing" },
        { label: "Pricing", href: "#pricing" },
        { label: "Desktop app", href: "/download/desktop" },
        { label: "Log in", href: "#esi-login-heading" },
      ],
    },
    {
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
    {
      title: "Platform",
      links: [
        { label: "Web workspace", href: "/login" },
        { label: "Esi Desktop", href: "/download/desktop" },
        { label: "Pair a folder", href: "/#desktop" },
        { label: "Windows", href: "/download/desktop" },
      ],
    },
    {
      title: "Resources",
      links: [
        { label: "Flow", href: "/#story-memory" },
        { label: "FAQ", href: "#faq" },
        { label: "Begin", href: "#esi-login-heading" },
        { label: "Legal", href: "/legal" },
      ],
    },
    {
      title: "Company",
      links: [
        { label: "Powered by aba", href: "/" },
        { label: "Product roadmap", href: "/#story-memory" },
        { label: "Desktop release", href: "/download/desktop" },
      ],
    },
    {
      title: "Help & legal",
      links: [
        { label: "Terms of service", href: "/legal/terms" },
        { label: "Privacy policy", href: "/legal/privacy" },
        { label: "Installer agreement", href: "/legal/installer-agreement" },
        { label: "Legal hub", href: "/legal" },
      ],
    },
  ] satisfies readonly SiteFooterColumn[],
} as const;
