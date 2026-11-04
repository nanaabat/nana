import { DOUD_MODEL_DISPLAY, DOUD_MODEL_WORLD_CARDS } from "@/lib/doud/model-display";
import { TAKE_BACK_YOUR_TIME_LABEL } from "@/lib/nav/marketing-signup";

/**
 * Lands directly on Doud's four characteristics.
 * Rewind, Fast Forward, Collaborate, and Preserve are how Doud works, not separate products.
 */
export function DoudModelWorldPage() {
  return (
    <main className="esi-doud-world">
      <div className="esi-doud-world__inner">
        <h1 className="esi-doud-world__title">{TAKE_BACK_YOUR_TIME_LABEL}</h1>
        <ul className="esi-doud-world__grid">
          {DOUD_MODEL_WORLD_CARDS.map((card) => (
            <li key={card.slug} className="esi-doud-world__card">
              <h2 className="esi-doud-world__card-name">{DOUD_MODEL_DISPLAY[card.slug]}</h2>
              <p className="esi-doud-world__card-blurb">{card.blurb}</p>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
