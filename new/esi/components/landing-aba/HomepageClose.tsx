import { LandingCta } from "@/components/landing-aba/LandingCta";
import { PHYSICAL_OS, type LandingVoice } from "@/lib/copy/physical-os";

/** Closing invitation. The button uses the existing Begin path into signup. */
export function HomepageClose({ voice = "doud" }: { voice?: LandingVoice }) {
  const esi = voice === "esi-os";
  return (
    <section className="esi-home-close" id="lets-make" aria-labelledby="lets-make-title">
      <h2 id="lets-make-title" className="esi-home-close__title">
        {esi ? "Esi." : "Dude, Doud!"}
      </h2>
      <p className="esi-home-close__line">
        {esi ? PHYSICAL_OS.subline : "Got something in mind? Let's make it happen."}
      </p>
      <LandingCta variant="closing" label={esi ? "Begin" : "Let's make something"} />
    </section>
  );
}
