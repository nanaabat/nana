"use client";

import Image from "next/image";
import { TransparentDoudClip } from "@/components/doud-film/TransparentDoudClip";
import { PlayConnect, PlayQueueForm } from "@/components/time-machine-game/PlaySignup";
import type { EsiTheme } from "@/lib/theme/resolve-esi-theme";
import { useEsiTheme } from "@/lib/theme/use-esi-theme";

type Props = {
  referralCode?: string | null;
  theme?: EsiTheme;
};

function SneakPeekDark() {
  return (
    <div className="esi-doud-stage">
      <TransparentDoudClip kind="travel" framed />
      <h1 className="esi-public-queue__headline esi-sneak-peek__headline">
        See what is possible when physical creation moves with time
      </h1>
      <PlayConnect social={false} />
    </div>
  );
}

function SneakPeekStill() {
  return (
    <div className="esi-sneak-peek">
      <figure className="esi-sneak-peek__figure">
        <Image
          src="/landing/doud-campus-douding.png"
          alt=""
          width={280}
          height={280}
          className="esi-doudt-click__doud"
          priority
        />
      </figure>
      <PlayQueueForm
        headline="Wanna sneak a peek?"
        subline="You have to."
        ctaLabel="Continue"
        formAriaLabel="Sneak Peek"
      />
    </div>
  );
}

export function SneakPeekStage({ theme = "light" }: Props) {
  const live = useEsiTheme(theme);
  if (live !== "dark") return <SneakPeekStill />;
  return <SneakPeekDark />;
}
