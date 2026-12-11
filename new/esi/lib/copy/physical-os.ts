/**
 * Messaging for esixvv.com only. Other hosts keep the Doud landing copy.
 */
export const PHYSICAL_OS = {
  name: "Esi",
  headline: "Esi",
  line: "The operating system for physical systems.",
  subline: "Making the physical world programmable, intelligent and coordinated.",
  description:
    "The operating system for physical systems. Making the physical world programmable, intelligent and coordinated.",
  twitter: "@esixvv",
  origin: "https://esixvv.com",
  ogAlt: "Esi, the operating system for physical systems.",
  copyright: "© 2026 Esi",
} as const;

/** esixvv.com menu and footer. No Doud, no OOO. */
export const ESI_OS_NAV = [
  { label: "Home", href: "/" },
  { label: "Cars", href: "#esi-car" },
  { label: "Engines", href: "#esi-engine" },
  { label: "Planes", href: "#esi-plane" },
  { label: "Robots", href: "#esi-robot" },
  { label: "Contact", href: "/contact-sales" },
] as const;

export type LandingVoice = "doud" | "esi-os";

export function isEsixvvHost(host: string | null | undefined): boolean {
  if (!host) return false;
  const name = host.split(":")[0].toLowerCase();
  return name === "esixvv.com" || name === "www.esixvv.com";
}

export function landingVoiceForHost(host: string | null | undefined): LandingVoice {
  return isEsixvvHost(host) ? "esi-os" : "doud";
}
