import { DoudClip } from "@/components/landing-aba/DoudClip";
import { DOUD_CLIPS } from "@/components/landing-aba/doud-clips";
import { FashionGridDesktop } from "@/components/landing-aba/fashion-collab/FashionGridDesktop";

/** Phone film. One monitor per beat, with the clip that matches the line. */
export function FashionPhoneStack() {
  return (
    <div className="esi-phone-beats">
      <section className="esi-phone-beat">
        <p className="esi-phone-beat__copy">
          <strong>Doud sketches on a model in Blender.</strong>
        </p>
        <FashionGridDesktop gridReveal={1} desktopForm={1} title="Blender">
          <DoudClip {...DOUD_CLIPS.blender} />
        </FashionGridDesktop>
      </section>
      <section className="esi-phone-beat">
        <p className="esi-phone-beat__copy">
          <strong>Doud draws on a chair in FreeCAD.</strong>
        </p>
        <FashionGridDesktop gridReveal={1} desktopForm={1} title="FreeCAD">
          <DoudClip {...DOUD_CLIPS.freecad} />
        </FashionGridDesktop>
      </section>
      <section className="esi-phone-beat">
        <p className="esi-phone-beat__copy">
          <strong>Doud sketches on a chair in Inkscape.</strong>
        </p>
        <FashionGridDesktop gridReveal={1} desktopForm={1} title="Inkscape">
          <DoudClip {...DOUD_CLIPS.inkscape} />
        </FashionGridDesktop>
      </section>
    </div>
  );
}
