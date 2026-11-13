import { EsiLogoMark } from "@/components/brand/EsiLogo";
import {
  reservedBrandOtherSurfaceHref,
  type ReservedBrandProfile as ReservedBrand,
  type ReservedBrandSurface,
} from "@/lib/profile/reserved-brand-profiles";
import "@/app/reserved-brand-profile.css";

type Props = {
  profile: ReservedBrand;
  surface: ReservedBrandSurface;
};

/** Reserved @esi and @aba on Douding and Douds. No follower counts. Not a customer account. */
export function ReservedBrandProfile({ profile, surface }: Props) {
  const other = reservedBrandOtherSurfaceHref(profile.handle, surface);

  return (
    <section className="esi-reserved-brand" aria-label={`@${profile.handle}`}>
      <header className="esi-reserved-brand__hero">
        {profile.handle === "esi" ? (
          <EsiLogoMark size={72} className="esi-reserved-brand__logo" />
        ) : (
          <span className="esi-reserved-brand__mark" aria-hidden>
            A
          </span>
        )}
        <div>
          <h1 className="esi-reserved-brand__name">{profile.displayName}</h1>
          <p className="esi-reserved-brand__handle">@{profile.handle}</p>
        </div>
      </header>
      <p className="esi-reserved-brand__other">
        <a href={other.href}>{other.label}</a>
      </p>
    </section>
  );
}
