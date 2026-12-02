import { DoudBodyCtas } from "@/components/doud-home/DoudBodyCtas";
import { DoudGuitarStill } from "@/components/doud-home/DoudGuitarStill";
import { DoudPossible } from "@/components/doud-home/DoudPossible";
import { DoudSiteFooter } from "@/components/site/DoudSiteFooter";

export function DoudHome() {
  return (
    <div className="doud-home">
      <main>
        <section className="doud-home__hero">
          <p className="doud-home__kicker">A companion for making physical things</p>
          <h1>Doud is your making buddy.</h1>
          <p className="doud-home__lede">
            Talk, sketch, and build in the apps you already use. Rewind a mistake. Fast-forward an
            idea. Nothing is lost.
          </p>
          <DoudBodyCtas />
        </section>

        <DoudPossible />

        <section className="doud-home__section" aria-labelledby="doud-see">
          <h2 id="doud-see">See it work</h2>
          <p className="doud-home__section-lede">
            Watch Doud keep a design&apos;s history while you work in the tools you already use.
          </p>
          <DoudGuitarStill />
        </section>

        <section className="doud-home__close">
          <h2>Got something in mind?</h2>
          <p>Join the list, or book a short look at how Doud keeps the memory of your work.</p>
          <DoudBodyCtas />
        </section>
      </main>
      <DoudSiteFooter />
    </div>
  );
}
