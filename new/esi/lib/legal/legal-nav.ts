export type LegalNavItem = {
  href: string;
  label: string;
};

/** Public legal hub sidebar — invite-only agreements are omitted. */
export const LEGAL_NAV: LegalNavItem[] = [
  { href: "/legal", label: "Legal" },
  { href: "/legal/installer-agreement", label: "Installer license" },
  { href: "/legal/terms", label: "Terms" },
  { href: "/legal/usage-limits", label: "Usage limits" },
  { href: "/legal/privacy", label: "Privacy" },
  { href: "/legal/doud-campus-beta", label: "Doud Campus Terms" },
  { href: "/legal/doud-campus-privacy", label: "Doud Campus Privacy" },
  { href: "/echo", label: "Echo" },
];
