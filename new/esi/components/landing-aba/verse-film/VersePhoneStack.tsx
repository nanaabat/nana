import { FashionGridDesktop } from "@/components/landing-aba/fashion-collab/FashionGridDesktop";
import { FashionJamesDesktop } from "@/components/landing-aba/fashion-collab/FashionJamesDesktop";
import { VerseToolArt, VerseVaultArt } from "@/components/landing-aba/verse-film/VerseSheetArt";

/**
 * Phone tools film. Rhino, then the drawings, then the overlap, each in its own scroll beat.
 */
export function VersePhoneStack() {
  return (
    <div className="esi-phone-beats">
      <section className="esi-phone-beat">
        <p className="esi-phone-beat__copy">
          <strong>Rhino develops the garment.</strong> The form, in the tool you already use.
        </p>
        <FashionJamesDesktop enter={1} join={0} hold={1} title="doud.rhino">
          <VerseToolArt role="rhino" draw={1} landed={0} />
        </FashionJamesDesktop>
      </section>
      <section className="esi-phone-beat">
        <p className="esi-phone-beat__copy">
          <strong>Illustrator develops the drawings.</strong> Look I, II, and III.
        </p>
        <FashionJamesDesktop enter={1} join={0} hold={1} title="doud.illustrator">
          <VerseToolArt role="illustrator" draw={1} landed={0} />
        </FashionJamesDesktop>
      </section>
      <section className="esi-phone-beat esi-phone-beat--overlap">
        <p className="esi-phone-beat__copy">
          <strong>They refine each other.</strong> The drawing updates the model. The model updates the drawing. Vault keeps both.
        </p>
        <div className="esi-phone-overlap">
          <FashionGridDesktop gridReveal={1} desktopForm={1} title="vault">
            <div className="esi-fc-sketch-dock">
              <VerseVaultArt form={1} flats={1} />
            </div>
          </FashionGridDesktop>
          <div className="esi-phone-overlap__tool">
            <FashionJamesDesktop enter={1} join={0} hold={1} title="doud.rhino">
              <VerseToolArt role="rhino" draw={1} landed={1} />
            </FashionJamesDesktop>
          </div>
          <div className="esi-phone-overlap__tool">
            <FashionJamesDesktop enter={1} join={0} hold={1} title="doud.illustrator">
              <VerseToolArt role="illustrator" draw={1} landed={1} />
            </FashionJamesDesktop>
          </div>
        </div>
      </section>
    </div>
  );
}
