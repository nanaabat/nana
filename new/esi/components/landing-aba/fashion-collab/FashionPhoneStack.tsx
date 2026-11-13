import { FashionGridDesktop } from "@/components/landing-aba/fashion-collab/FashionGridDesktop";
import { FashionHfStill } from "@/components/landing-aba/fashion-collab/FashionHfStill";
import { FashionJamesDesktop } from "@/components/landing-aba/fashion-collab/FashionJamesDesktop";

/**
 * Phone dresses film. One full-width computer per viewport, stacked in the scroll.
 */
export function FashionPhoneStack() {
  return (
    <div className="esi-phone-beats">
      <section className="esi-phone-beat">
        <p className="esi-phone-beat__copy">
          <strong>You sketch the dresses.</strong> Full silhouette. Floor to hem.
        </p>
        <FashionGridDesktop gridReveal={1} desktopForm={1} title="collection.sketch">
          <div className="esi-fc-sketch-dock">
            <FashionHfStill variant="dresses" progress={1} fit />
          </div>
        </FashionGridDesktop>
      </section>
      <section className="esi-phone-beat">
        <p className="esi-phone-beat__copy">
          <strong>James sketches the shoes.</strong> Another screen. Another branch.
        </p>
        <FashionJamesDesktop enter={1} join={0} hold={1} title="james.sketch">
          <FashionHfStill variant="shoes" progress={1} fit />
        </FashionJamesDesktop>
      </section>
      <section className="esi-phone-beat">
        <p className="esi-phone-beat__copy">
          <strong>James keeps creating.</strong> Doud keeps everything connected.
        </p>
        <FashionGridDesktop gridReveal={1} desktopForm={1} title="timeline.unified">
          <div className="esi-fc-sketch-dock">
            <FashionHfStill variant="complete" progress={1} fit />
          </div>
        </FashionGridDesktop>
      </section>
    </div>
  );
}
