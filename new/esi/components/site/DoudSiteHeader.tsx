import Link from "next/link";
import { DoudMark } from "@/components/brand/MarketingHeaderLogo";
import { DoudSiteMenu } from "@/components/site/DoudSiteMenu";
import { InviteFriend } from "@/components/site/InviteFriend";

/** Shared public header. Mark on the left. Log in and Invite a friend on the right. */
export function DoudSiteHeader() {
  return (
    <header className="doud-bar">
      <div className="doud-bar__inner">
        <Link href="/" className="doud-bar__brand" aria-label="Doud">
          <DoudMark />
          <span className="doud-bar__word">Doud</span>
        </Link>
        <nav className="doud-bar__nav" aria-label="Site">
          <DoudSiteMenu />
          <Link href="/login" className="doud-bar__link">
            Log in
          </Link>
          <InviteFriend />
        </nav>
      </div>
    </header>
  );
}
