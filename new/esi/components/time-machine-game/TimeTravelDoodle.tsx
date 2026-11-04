"use client";

import { useState } from "react";
import Link from "next/link";
import { DoudMachine } from "@/components/doud-film/DoudMachine";
import { VisitorConnect } from "@/components/marketing/VisitorConnect";
import { BracketButton } from "@/components/time-machine-game/BracketControl";
import type { DoudFilmId } from "@/lib/doud-film/clips";
import { SNEAK_PEEK_PATH } from "@/lib/nav/public-site-menu";
import { MARKETING_WAITLIST_TIER_SNEAK_PEEK } from "@/lib/waitlist/marketing-tiers";
import "@/components/doud-film/doud-film.css";

const TAPE_MAX = 5;

export function TimeTravelDoodle() {
  const [index, setIndex] = useState(2);
  const [clip, setClip] = useState<DoudFilmId>("slow");
  const [playId, setPlayId] = useState(0);
  const [line, setLine] = useState("Time is not working.");
  const [ended, setEnded] = useState(false);

  function nudge(direction: "rewind" | "forward") {
    setClip(direction === "rewind" ? "rewind" : "forward");
    setPlayId((value) => value + 1);
    if (direction === "rewind") {
      const next = Math.max(0, index - 1);
      setIndex(next);
      if (next === 0) {
        setEnded(true);
        setLine("The rewind tape ended. Doud is still here.");
      } else {
        setLine("Doud went backward.");
      }
      return;
    }
    const next = Math.min(TAPE_MAX, index + 1);
    setIndex(next);
    if (next === TAPE_MAX) {
      setEnded(true);
      setLine("The fast forward tape ended. Doud is still here.");
    } else {
      setLine("Doud ran ahead.");
    }
  }

  return (
    <div className="esi-doud-stage esi-public-marketing__main">
      <h1 className="esi-public-queue__headline">{line}</h1>
      <DoudMachine clip={clip} playId={playId} tapeIndex={index} />
      <div className="esi-landing__memory-actions">
        <BracketButton onClick={() => nudge("rewind")}>rewind</BracketButton>
        <BracketButton onClick={() => nudge("forward")}>fast forward</BracketButton>
      </div>
      {ended ? (
        <VisitorConnect tier={MARKETING_WAITLIST_TIER_SNEAK_PEEK} nextPath={SNEAK_PEEK_PATH} joinWhenSignedIn />
      ) : null}
      <Link href="/login" className="esi-doud-status">
        I&apos;ve played before
      </Link>
    </div>
  );
}
