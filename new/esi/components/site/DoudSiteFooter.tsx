import Link from "next/link";
import { PUBLIC_CONNECT_NAV_LINKS } from "@/lib/nav/public-site-menu";

const CONNECT = PUBLIC_CONNECT_NAV_LINKS.filter(
  (link) => link.id === "instagram" || link.id === "x" || link.id === "iii" || link.id === "vault",
);

export function DoudSiteFooter({ className = "" }: { className?: string }) {
  return (
    <footer className={`doud-foot${className ? ` ${className}` : ""}`}>
      <p className="doud-foot__copy">© 2026 Doud</p>
      <nav className="doud-foot__nav" aria-label="Footer">
        <Link href="/legal/privacy">Privacy</Link>
        <Link href="/legal/terms">Terms</Link>
        {CONNECT.map((link) => (
          <a key={link.id} href={link.href} target="_blank" rel="noopener noreferrer">
            {link.id === "iii" || link.id === "vault"
              ? `${link.label} ${link.display ?? ""}`.trim()
              : link.display || link.label}
          </a>
        ))}
      </nav>
    </footer>
  );
}
