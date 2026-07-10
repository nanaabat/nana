import Link from "next/link";
import { MORPHO_BRAND } from "@/lib/copy/morpho";
import "@/app/signup-chronicle.css";
import "@/app/ii-i-public.css";

export default function MorphoProfileNotFound() {
  return (
    <main className="esi-public-profile morpho-not-found">
      <div className="esi-public-profile__ambient" aria-hidden />
      <div className="morpho-not-found__inner">
        <p className="morpho-not-found__brand">{MORPHO_BRAND.app}</p>
        <h1 className="morpho-not-found__title">This II.I page isn’t public yet</h1>
        <p className="morpho-not-found__body">
          Pages appear at <code>/u/handle</code> after onboarding is complete. Check the handle, or
          explore people already sharing their process.
        </p>
        <div className="morpho-not-found__actions">
          <Link href="/explore" className="morpho-not-found__cta">
            Explore
          </Link>
          <Link href="/begin" className="morpho-not-found__link">
            Begin with Esi
          </Link>
        </div>
      </div>
    </main>
  );
}
