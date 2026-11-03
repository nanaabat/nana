import Link from "next/link";
import { DoudSurfaceLink } from "@/components/doud/DoudSurfaceLink";
import { BEGIN_PATH } from "@/lib/auth/returning-visitor";
import {
  DOUD_MODEL_WORLD_CARDS,
  doudModelDisplayName,
  productHref,
} from "@/lib/doud/model-display";
import {
  DOUDING_LABEL,
  DOUDING_PATH,
  DOUDS_LABEL,
  DOUDS_PATH,
  DOUD_TRAVEL_LABEL,
  DOUD_TRAVEL_PATH,
} from "@/lib/doud/doud-surface-nav";
import { DOOD_NAME } from "@/lib/ooo/dood";
import { marketingSignupHref } from "@/lib/nav/marketing-signup";

export function DoudModelWorldPage() {
  return (
    <main className="esi-doud-world">
      <div className="esi-doud-world__inner">
        <p className="esi-doud-world__kicker">{DOOD_NAME} + OOO</p>
        <h1 className="esi-doud-world__title">Take back your time.</h1>
        <p className="esi-doud-world__lede">
          Install {DOOD_NAME} once in CAD. OOO remembers your work. Four models inside {DOOD_NAME}{" "}
          cover history, forward, collaboration, and CAD handoffs.
        </p>
        <div className="esi-doud-world__actions">
          <Link href={BEGIN_PATH} className="esi-doud-world__cta esi-doud-world__cta--primary">
            Begin
          </Link>
          <Link href={marketingSignupHref()} className="esi-doud-world__cta">
            Create free account
          </Link>
          <Link href="/dood" className="esi-doud-world__cta esi-doud-world__cta--muted">
            Install {DOOD_NAME}
          </Link>
          <Link href={DOUD_TRAVEL_PATH} className="esi-doud-world__cta esi-doud-world__cta--muted">
            {DOUD_TRAVEL_LABEL}
          </Link>
          <Link href={DOUDING_PATH} className="esi-doud-world__cta esi-doud-world__cta--muted">
            {DOUDING_LABEL}
          </Link>
          <DoudSurfaceLink href={DOUDS_PATH} className="esi-doud-world__cta esi-doud-world__cta--muted">
            {DOUDS_LABEL}
          </DoudSurfaceLink>
        </div>

        <ul className="esi-doud-world__grid">
          {DOUD_MODEL_WORLD_CARDS.map((card) => (
            <li key={card.slug}>
              <Link href={productHref(card.slug)} className="esi-doud-world__card">
                <p className="esi-doud-world__card-name">{doudModelDisplayName(card.slug)}</p>
                <p className="esi-doud-world__card-blurb">{card.blurb}</p>
                <span className="esi-doud-world__card-link">Product story</span>
              </Link>
            </li>
          ))}
        </ul>

        <p className="esi-doud-world__foot">
          Scroll the live demo on the{" "}
          <Link href="/#neo-compare" className="esi-doud-world__inline">
            home page time machine
          </Link>
          , then open a model story above.
        </p>
      </div>
    </main>
  );
}
