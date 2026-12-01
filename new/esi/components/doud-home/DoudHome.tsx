import { DoudBodyCtas } from "@/components/doud-home/DoudBodyCtas";
import { DoudGuitarStill } from "@/components/doud-home/DoudGuitarStill";
import { DoudSiteFooter } from "@/components/site/DoudSiteFooter";

const CARDS = [
  {
    title: "Works in your tools",
    body: "Talk to Doud, sketch together, or just start making. A companion can sit over the apps you already use. You can also open Doud in a browser or on a phone.",
  },
  {
    title: "Keeps every version",
    body: "Doud remembers how a design changed. Go back to a moment that worked, try another direction, and keep building without starting over.",
  },
  {
    title: "One memory across apps",
    body: "Work can stay connected when you move between tools, for example Rhino, Illustrator, and Blender, instead of ending up as a pile of disconnected files.",
  },
  {
    title: "You stay in control",
    body: "Doud asks before it changes a file or shares work. It refuses weapons and violence requests, and it fails closed. A refusal is written to an audit log.",
  },
] as const;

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

        <section className="doud-home__section" aria-labelledby="doud-does">
          <h2 id="doud-does">What Doud does</h2>
          <div className="doud-home__cards">
            {CARDS.map((card) => (
              <article key={card.title} className="doud-home__card">
                <h3>{card.title}</h3>
                <p>{card.body}</p>
              </article>
            ))}
          </div>
        </section>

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
