import Link from "next/link";
import type { ExploreDesigner } from "@/lib/db/profiles";

type Props = {
  designers: ExploreDesigner[];
};

export function ExploreDesignersGrid({ designers }: Props) {
  if (!designers.length) {
    return (
      <div className="esi-explore__empty">
        <p>No public portfolios yet — be the first.</p>
        <Link href="/signup" className="esi-signup__submit esi-explore__cta">
          Create yours free
        </Link>
      </div>
    );
  }

  return (
    <ul className="esi-explore__grid">
      {designers.map((d) => {
        const initials = d.displayName
          .split(/\s+/)
          .map((p) => p[0])
          .join("")
          .slice(0, 2)
          .toUpperCase();

        return (
          <li key={d.handle}>
            <Link href={`/u/${d.handle}`} className="esi-explore__card">
              <div className="esi-explore__avatar" aria-hidden>
                {d.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={d.avatarUrl} alt="" />
                ) : (
                  <span>{initials}</span>
                )}
              </div>
              <div>
                <p className="esi-explore__handle">@{d.handle}</p>
                <p className="esi-explore__name">{d.displayName}</p>
                <p className="esi-explore__tagline">{d.tagline || "Public Chronicle on Esi"}</p>
                {d.publicProjectCount > 0 ? (
                  <p className="esi-explore__meta">
                    {d.publicProjectCount} public {d.publicProjectCount === 1 ? "vault" : "vaults"}
                  </p>
                ) : null}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
