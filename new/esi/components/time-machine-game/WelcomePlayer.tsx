"use client";

import { useEffect, useState } from "react";
import { BracketLink } from "@/components/time-machine-game/BracketControl";

export function WelcomePlayer() {
  const [username, setUsername] = useState("");
  const [problem, setProblem] = useState("");

  useEffect(() => {
    const error = new URLSearchParams(window.location.search).get("error");
    if (error === "invalid") {
      setProblem("That link is used up or expired. Ask for a new one.");
      return;
    }
    if (error === "unavailable") {
      setProblem("Player store is not configured.");
      return;
    }
    let cancelled = false;
    fetch("/api/tm-game/session")
      .then((res) => res.json())
      .then((data: { player?: { username?: string; verified?: boolean } | null }) => {
        if (cancelled) return;
        if (!data.player?.verified || !data.player.username) {
          setProblem("That link is used up or expired. Ask for a new one.");
          return;
        }
        setUsername(data.player.username);
      })
      .catch(() => {
        if (!cancelled) setProblem("Player store is not configured.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (problem) {
    return (
      <div className="esi-tm-game">
        <p>{problem}</p>
        <BracketLink href="/time-travel/play/join">Back</BracketLink>
      </div>
    );
  }
  if (!username) {
    return (
      <div className="esi-tm-game">
        <p>Checking the link.</p>
      </div>
    );
  }
  return (
    <div className="esi-tm-game">
      <h1>Welcome to the game, @{username}.</h1>
      <BracketLink href="/time-travel/play/challenges">Choose your challenge</BracketLink>
    </div>
  );
}
