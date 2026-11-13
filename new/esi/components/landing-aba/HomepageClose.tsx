import { LandingCta } from "@/components/landing-aba/LandingCta";

/** Closing invitation. The button uses the existing Begin path into signup. */
export function HomepageClose() {
  return (
    <section className="esi-home-close" id="lets-make" aria-labelledby="lets-make-title">
      <h2 id="lets-make-title" className="esi-home-close__title">
        Dude, Doud!
      </h2>
      <p className="esi-home-close__line">Got something in mind? Let&apos;s make it happen.</p>
      <LandingCta variant="closing" label="Let's make something" />
    </section>
  );
}
