"use client";

import { useEffect, useState } from "react";
import { DOUD_FILM, type DoudFilmId } from "@/lib/doud-film/clips";

type Props = {
  clip: DoudFilmId;
  playId?: number;
  button?: boolean;
};

/** Transparent Doud loop. `playId` restarts the clip on each press. */
export function DoudFilm({ clip, playId = 0, button = false }: Props) {
  const [still, setStill] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setStill(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  const file = still ? DOUD_FILM.poster : DOUD_FILM[clip];
  return (
    <img
      className={button ? "esi-doud-film esi-doud-film--button" : "esi-doud-film"}
      src={`${file}?p=${playId}`}
      alt=""
      draggable={false}
    />
  );
}
