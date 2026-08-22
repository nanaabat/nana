"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";

type Scope = "all" | "following";

export function ExploreFeedScope({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const scope: Scope = searchParams.get("scope") === "following" ? "following" : "all";

  function hrefFor(next: Scope) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "all") params.delete("scope");
    else params.set("scope", "following");
    const q = params.toString();
    return q ? `${pathname}?${q}` : pathname;
  }

  return (
    <div className="ii1-feed-scope" role="tablist" aria-label="Feed scope">
      <Link
        href={hrefFor("all")}
        className={`ii1-feed-scope__tab${scope === "all" ? " is-active" : ""}`}
        role="tab"
        aria-selected={scope === "all"}
      >
        For You
      </Link>
      <Link
        href={
          signedIn
            ? hrefFor("following")
            : ii1WelcomeHref({ tab: "signin", next: "/explore?scope=following" })
        }
        className={`ii1-feed-scope__tab${scope === "following" ? " is-active" : ""}`}
        role="tab"
        aria-selected={scope === "following"}
        aria-disabled={!signedIn}
      >
        Following
      </Link>
    </div>
  );
}
