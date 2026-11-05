"use client";

import { DOUD_FILM, type DoudFilmId } from "@/lib/doud-film/clips";
import { useMarketingStill } from "@/lib/theme/use-marketing-still";

type Props = {
  clip: DoudFilmId;
  playId?: number;
  button?: boolean;
};

/** Transparent Doud loop. Light theme and reduced motion hold the poster. */
export function DoudFilm({ clip, playId = 0, button = false }: Props) {
  const still = useMarketingStill();
  const file = still ? DOUD_FILM.poster : DOUD_FILM[clip];
  return (
    <img
      className={button ? "esi-doud-film esi-doud-film--button" : "esi-doud-film"}
      src={still ? file : `${file}?p=${playId}`}
      alt=""
      draggable={false}
    />
  );
}
