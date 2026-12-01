import Link from "next/link";
import { DOUD_INSTAGRAM_HREF, DOUD_X_HREF } from "@/lib/nav/public-site-menu";

export function DoudSiteFooter({ className = "" }: { className?: string }) {
  return (
    <footer className={`doud-foot${className ? ` ${className}` : ""}`}>
      <p className="doud-foot__copy">© 2026 Aba HQ, Inc.</p>
      <nav className="doud-foot__nav" aria-label="Footer">
        <Link href="/legal/privacy">Privacy</Link>
        <Link href="/legal/terms">Terms</Link>
        <a href={DOUD_INSTAGRAM_HREF} target="_blank" rel="noopener noreferrer">
          Instagram
        </a>
        <a href={DOUD_X_HREF} target="_blank" rel="noopener noreferrer">
          X
        </a>
      </nav>
    </footer>
  );
}
