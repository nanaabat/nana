export type LegalNavItem = {
  href: string;
  label: string;
};

export const LEGAL_NAV: LegalNavItem[] = [
  { href: "/legal", label: "Legal" },
  { href: "/legal/installer-agreement", label: "Installer license" },
  { href: "/legal/terms", label: "Terms" },
  { href: "/legal/beta-agreement", label: "Beta agreement" },
  { href: "/legal/head-lead-agreement", label: "Head Lead contract" },
  { href: "/legal/usage-limits", label: "Usage limits" },
  { href: "/legal/privacy", label: "Privacy" },
  { href: "/echo", label: "Echo" },
];
