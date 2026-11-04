import { revealHiddenPercent, type RevealTier } from "@/lib/time-machine-game/reveal";

/** Existing Doud lamp, cropped so the waitlist line on the source file stays outside the frame. */
export function DoudReaction({ tier = 6 }: { tier?: RevealTier }) {
  const hidden = revealHiddenPercent(tier);
  if (hidden >= 100) return null;
  return (
    <span className="esi-tm-doud" style={{ ["--tm-doud-hide" as string]: `${hidden}%` }} aria-hidden>
      <img src="/brand/doud-og.png" alt="" />
    </span>
  );
}
