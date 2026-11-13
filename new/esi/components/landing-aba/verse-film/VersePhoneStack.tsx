import { FashionGridDesktop } from "@/components/landing-aba/fashion-collab/FashionGridDesktop";
import { FashionHfStill } from "@/components/landing-aba/fashion-collab/FashionHfStill";

/**
 * Phone tools film. Three full-width computers, same as the dresses film.
 */
export function VersePhoneStack() {
  return (
    <div className="esi-phone-beats">
      <section className="esi-phone-beat">
        <p className="esi-phone-beat__copy">
          <strong>Ksenia builds the form in Rhino.</strong>
        </p>
        <FashionGridDesktop gridReveal={1} desktopForm={1} title="ksenia.rhino">
          <div className="esi-fc-sketch-dock">
            <FashionHfStill variant="complete" progress={1} fit />
          </div>
        </FashionGridDesktop>
      </section>
      <section className="esi-phone-beat">
        <p className="esi-phone-beat__copy">
          <strong>Ksenia draws the looks in Illustrator.</strong>
        </p>
        <FashionGridDesktop gridReveal={1} desktopForm={1} title="ksenia.illustrator">
          <div className="esi-fc-sketch-dock">
            <FashionHfStill variant="dresses" progress={1} fit />
          </div>
        </FashionGridDesktop>
      </section>
      <section className="esi-phone-beat">
        <p className="esi-phone-beat__copy">
          <strong>Doud carries the drawings back to Rhino.</strong>
        </p>
        <FashionGridDesktop gridReveal={1} desktopForm={1} title="ksenia.rhino">
          <div className="esi-fc-sketch-dock esi-vf-screen is-linked">
            <div className="esi-vf-screen__form">
              <FashionHfStill variant="complete" progress={1} fit />
            </div>
            <div className="esi-vf-screen__looks">
              <FashionHfStill variant="dresses" progress={1} fit />
            </div>
          </div>
        </FashionGridDesktop>
      </section>
    </div>
  );
}
