"use client";

import { useEffect, useRef, useState } from "react";
import { useEsiTheme } from "@/lib/theme/use-esi-theme";

const ROUND_MS = 30_000;

type Spot = { id: number; x: number; y: number; due: number };
type Phase = "idle" | "play" | "done";

/** A short race. Click a moment before Doud does. */
export function MomentRace() {
  const theme = useEsiTheme();
  const mascot = theme === "dark" ? "/doud-film/poster.png" : "/doud-film/poster-light.png?v=2";
  const [phase, setPhase] = useState<Phase>("idle");
  const [you, setYou] = useState(0);
  const [doud, setDoud] = useState(0);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [place, setPlace] = useState({ x: 46, y: 42 });
  const [reduce, setReduce] = useState(false);
  const spotsRef = useRef<Spot[]>([]);
  const scoreRef = useRef({ you: 0, doud: 0 });
  const phaseRef = useRef<Phase>("idle");

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduce(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (phase !== "play") return;
    const started = performance.now();
    let nextSpawn = started + 500;
    let nextId = 1;
    let frame = 0;

    const tick = (now: number) => {
      if (phaseRef.current !== "play") return;
      if (now - started >= ROUND_MS) {
        phaseRef.current = "done";
        spotsRef.current = [];
        setSpots([]);
        setPhase("done");
        return;
      }
      let changed = false;
      if (now >= nextSpawn && spotsRef.current.length < 3) {
        spotsRef.current = [
          ...spotsRef.current,
          {
            id: nextId,
            x: 14 + Math.random() * 68,
            y: 16 + Math.random() * 58,
            due: now + 880 + Math.random() * 420,
          },
        ];
        nextId += 1;
        nextSpawn = now + 1100;
        changed = true;
      }
      const ripe = spotsRef.current.find((spot) => now >= spot.due);
      if (ripe) {
        spotsRef.current = spotsRef.current.filter((spot) => spot.id !== ripe.id);
        scoreRef.current.doud += 1;
        setDoud(scoreRef.current.doud);
        setPlace({ x: ripe.x, y: ripe.y });
        changed = true;
      }
      if (changed) setSpots([...spotsRef.current]);
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [phase]);

  function start() {
    spotsRef.current = [];
    scoreRef.current = { you: 0, doud: 0 };
    phaseRef.current = "play";
    setSpots([]);
    setYou(0);
    setDoud(0);
    setPlace({ x: 46, y: 42 });
    setPhase("play");
  }

  function take(id: number) {
    const spot = spotsRef.current.find((item) => item.id === id);
    if (!spot || phaseRef.current !== "play") return;
    spotsRef.current = spotsRef.current.filter((item) => item.id !== id);
    scoreRef.current.you += 1;
    setYou(scoreRef.current.you);
    setSpots([...spotsRef.current]);
  }

  const result = you === doud ? "It's a tie." : you > doud ? "You win." : "Doud wins.";

  return (
    <div className="esi-race" data-motion={reduce ? "reduce" : "full"}>
      {phase === "idle" ? null : (
        <p className="esi-race__score" aria-live="polite">
          {phase === "done" ? result : `You ${you} : Doud ${doud}`}
        </p>
      )}
      <div className="esi-race__stage">
        <img
          className="esi-race__mascot"
          src={mascot}
          alt=""
          style={{ left: `${place.x}%`, top: `${place.y}%` }}
        />
        {spots.map((spot) => (
          <button
            key={spot.id}
            type="button"
            className="esi-race__moment"
            style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
            aria-label="Moment"
            onClick={() => take(spot.id)}
          />
        ))}
      </div>
      {phase !== "play" ? (
        <button type="button" className="esi-race__again" onClick={start}>
          {phase === "idle" ? "Click to play" : "Play again"}
        </button>
      ) : null}
    </div>
  );
}
