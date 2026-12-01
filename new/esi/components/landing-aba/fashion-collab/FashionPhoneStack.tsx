import { DoudClip } from "@/components/landing-aba/DoudClip";
import { DOUD_CLIPS } from "@/components/landing-aba/doud-clips";
import { FashionGridDesktop } from "@/components/landing-aba/fashion-collab/FashionGridDesktop";

/** Phone film. One monitor per beat, with the Doud clip that matches the line. */
export function FashionPhoneStack() {
  return (
    <div className="esi-phone-beats">
      <section className="esi-phone-beat">
        <p className="esi-phone-beat__copy">
          <strong>Doud draws on the chair.</strong> In FreeCAD. On the model already open.
        </p>
        <FashionGridDesktop gridReveal={1} desktopForm={1} title="FreeCAD">
          <DoudClip {...DOUD_CLIPS.freecad} />
        </FashionGridDesktop>
      </section>
      <section className="esi-phone-beat">
        <p className="esi-phone-beat__copy">
          <strong>Hey Doud.</strong> It sketches a 120 by 80 by 40 mm box in Inkscape.
        </p>
        <FashionGridDesktop gridReveal={1} desktopForm={1} title="Inkscape">
          <DoudClip {...DOUD_CLIPS.hey} />
        </FashionGridDesktop>
      </section>
      <section className="esi-phone-beat">
        <p className="esi-phone-beat__copy">
          <strong>Build it.</strong> Doud checks the size in Blender.
        </p>
        <FashionGridDesktop gridReveal={1} desktopForm={1} title="Blender">
          <DoudClip {...DOUD_CLIPS.hey} />
        </FashionGridDesktop>
      </section>
    </div>
  );
}
