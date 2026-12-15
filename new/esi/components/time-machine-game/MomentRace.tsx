"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  MIN_CLICK_GAP_MS,
  ROUND_GAP_MS,
  ROUNDS,
  auditMatch,
  buildMatch,
  reactionFor,
  scoreRound,
  type ClickInput,
  type ClickOutcome,
  type RoundLive,
  type Target,
} from "@/lib/doud-click/rules";
import { clickUsernameMessage, validateClickUsername } from "@/lib/doud-click/username";
import { useEsiTheme } from "@/lib/theme/use-esi-theme";

type Phase = "idle" | "play" | "gap" | "done";
type Spot = { id: number; x: number; y: number; golden: boolean };
type Recent = { points: number; outcome: ClickOutcome };

type Finish = {
  youPoints: number;
  doudPoints: number;
  youRounds: number;
  doudRounds: number;
  outcome: ClickOutcome;
  saved: boolean;
  needsUsername: boolean;
  message: string;
};

const TITLES: Record<ClickOutcome, string> = {
  win: "You win.",
  loss: "Doud wins.",
  tie: "It's a tie.",
};

function localSeed(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] || 1;
}

export function MomentRace({ onSaved }: { onSaved?: () => void }) {
  const theme = useEsiTheme();
  const mascot = theme === "dark" ? "/doud-film/poster.png" : "/doud-film/poster-light.png?v=2";
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState(0);
  const [you, setYou] = useState(0);
  const [doud, setDoud] = useState(0);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [place, setPlace] = useState({ x: 50, y: 46 });
  const [reaction, setReaction] = useState("");
  const [result, setResult] = useState<Finish | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [best, setBest] = useState<number | null>(null);
  const [recent, setRecent] = useState<Recent[]>([]);
  const [name, setName] = useState("");
  const [nameMessage, setNameMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [arming, setArming] = useState(false);
  const [reduce, setReduce] = useState(false);
  const [runId, setRunId] = useState(0);

  const phaseRef = useRef<Phase>("idle");
  const roundRef = useRef(0);
  const seedRef = useRef(1);
  const tokenRef = useRef<string | null>(null);
  const clicksRef = useRef<ClickInput[]>([]);
  const roundsRef = useRef<Target[][]>([]);
  const roundStartRef = useRef(0);
  const gapStartRef = useRef(0);
  const lastGapRef = useRef(-1_000_000);
  const takenRef = useRef(new Set<number>());
  const closedRef = useRef(-1);
  const finishRef = useRef(false);
  const playIdRef = useRef(0);
  const lastShownRef = useRef(0);
  const reactUntilRef = useRef(0);
  const reactionRef = useRef("");
  const sigRef = useRef("");
  const winsRef = useRef({ you: 0, doud: 0 });
  const totalsRef = useRef({ you: 0, doud: 0 });
  const onSavedRef = useRef(onSaved);
  const advanceRef = useRef<(now: number) => void>(() => {});
  onSavedRef.current = onSaved;

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduce(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    let cancel = false;
    fetch("/api/doud-click/account")
      .then((res) => res.json())
      .then((data: { username?: string | null; best?: number | null; recent?: Recent[] }) => {
        if (cancel) return;
        setUsername(data.username ?? null);
        setBest(typeof data.best === "number" ? data.best : null);
        setRecent(Array.isArray(data.recent) ? data.recent : []);
      })
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, []);

  function publish(nextYou: number, nextDoud: number, nextSpots: Spot[], line: string, nextPlace: { x: number; y: number } | null) {
    const sig = `${nextYou}|${nextDoud}|${nextSpots.map((spot) => spot.id).join(".")}|${line}|${nextPlace?.x ?? ""}|${nextPlace?.y ?? ""}`;
    if (sig === sigRef.current) return;
    sigRef.current = sig;
    setYou(nextYou);
    setDoud(nextDoud);
    setSpots(nextSpots);
    setReaction(line);
    if (nextPlace) setPlace(nextPlace);
  }

  function beginRound(index: number) {
    roundRef.current = index;
    roundStartRef.current = performance.now();
    lastGapRef.current = -1_000_000;
    takenRef.current = new Set();
    lastShownRef.current = 0;
    reactionRef.current = "";
    phaseRef.current = "play";
    sigRef.current = "";
    setRound(index);
    setPhase("play");
    setYou(0);
    setDoud(0);
    setSpots([]);
    setReaction("");
  }

  function finish() {
    if (finishRef.current) return;
    finishRef.current = true;
    phaseRef.current = "done";
    setPhase("done");
    setSpots([]);
    setReaction("");
    const playId = playIdRef.current;
    const audited = auditMatch(seedRef.current, clicksRef.current);
    const draft: Finish = audited.ok
      ? {
          youPoints: audited.youPoints,
          doudPoints: audited.doudPoints,
          youRounds: audited.youRounds,
          doudRounds: audited.doudRounds,
          outcome: audited.outcome,
          saved: false,
          needsUsername: false,
          message: tokenRef.current ? "Saving." : "",
        }
      : {
          youPoints: totalsRef.current.you,
          doudPoints: totalsRef.current.doud,
          youRounds: winsRef.current.you,
          doudRounds: winsRef.current.doud,
          outcome: winsRef.current.you === winsRef.current.doud ? "tie" : winsRef.current.you > winsRef.current.doud ? "win" : "loss",
          saved: false,
          needsUsername: false,
          message: "That score could not be saved.",
        };
    setResult(draft);
    const token = tokenRef.current;
    if (!token || !audited.ok) {
      if (!token) setResult({ ...draft, message: "Scores are not ready yet." });
      return;
    }
    const clicks = clicksRef.current.slice();
    void fetch("/api/doud-click/score", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, clicks }),
    })
      .then(async (res) => {
        const data = (await res.json()) as {
          error?: string;
          saved?: boolean;
          needsUsername?: boolean;
          username?: string;
          best?: number | null;
          recent?: Recent[];
          result?: { youPoints: number; doudPoints: number; youRounds: number; doudRounds: number; outcome: ClickOutcome };
        };
        if (playIdRef.current !== playId) return;
        if (!res.ok || !data.result) {
          setResult({ ...draft, message: data.error ?? "That score could not be saved." });
          return;
        }
        if (typeof data.best === "number") setBest(data.best);
        if (Array.isArray(data.recent)) setRecent(data.recent);
        if (data.username) setUsername(data.username);
        setResult({
          youPoints: data.result.youPoints,
          doudPoints: data.result.doudPoints,
          youRounds: data.result.youRounds,
          doudRounds: data.result.doudRounds,
          outcome: data.result.outcome,
          saved: Boolean(data.saved),
          needsUsername: Boolean(data.needsUsername),
          message: data.saved ? "Saved." : "",
        });
        if (data.saved) onSavedRef.current?.();
      })
      .catch(() => {
        if (playIdRef.current !== playId) return;
        setResult({ ...draft, message: "Scores are not ready yet." });
      });
  }

  function endRound(live: RoundLive) {
    if (closedRef.current === roundRef.current) return;
    closedRef.current = roundRef.current;
    totalsRef.current.you += live.you;
    totalsRef.current.doud += live.doud;
    if (live.you > live.doud) winsRef.current.you += 1;
    else if (live.doud > live.you) winsRef.current.doud += 1;
    const next = roundRef.current + 1;
    if (winsRef.current.you >= 2 || winsRef.current.doud >= 2 || next >= ROUNDS.length) {
      finish();
      return;
    }
    phaseRef.current = "gap";
    gapStartRef.current = performance.now();
    setPhase("gap");
    setRound(next);
    setSpots([]);
    setReaction("Faster.");
  }

  advanceRef.current = (now: number) => {
    if (phaseRef.current === "gap") {
      if (now - gapStartRef.current >= ROUND_GAP_MS) beginRound(roundRef.current + 1);
      return;
    }
    if (phaseRef.current !== "play") return;
    const index = roundRef.current;
    const targets = roundsRef.current[index] ?? [];
    const duration = ROUNDS[index].durationMs;
    const elapsed = now - roundStartRef.current;
    const shown = Math.min(Math.max(elapsed, 0), duration);
    const live = scoreRound(
      targets,
      clicksRef.current.filter((click) => click.round === index),
      shown,
    );
    const open = targets
      .filter((target) => target.spawnAt <= shown && shown < target.dueAt && !live.taken.includes(target.id))
      .map((target) => ({ id: target.id, x: target.x, y: target.y, golden: target.golden }));
    let line = reactionRef.current;
    let nextPlace: { x: number; y: number } | null = null;
    if (live.last && live.last.id !== lastShownRef.current) {
      lastShownRef.current = live.last.id;
      line = reactionFor(live.last.who, live.last.golden);
      reactUntilRef.current = now + 720;
      nextPlace = { x: live.last.x, y: live.last.y };
    } else if (line && line !== `x${live.combo}` && now > reactUntilRef.current) {
      line = "";
    }
    if (!line && live.combo > 1 && elapsed < duration) line = `x${live.combo}`;
    reactionRef.current = line;
    publish(live.you, live.doud, open, line, nextPlace);
    if (elapsed >= duration) endRound(live);
  };

  useEffect(() => {
    if (runId === 0) return;
    let alive = true;
    let frame = 0;
    const loop = (now: number) => {
      if (!alive) return;
      advanceRef.current(now);
      if (phaseRef.current === "play" || phaseRef.current === "gap") frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
    };
  }, [runId]);

  function take(id: number) {
    if (phaseRef.current !== "play") return;
    if (takenRef.current.has(id)) return;
    const target = (roundsRef.current[roundRef.current] ?? []).find((item) => item.id === id);
    if (!target) return;
    const at = Math.round(performance.now() - roundStartRef.current);
    if (at < target.spawnAt || at >= target.dueAt) return;
    if (at - lastGapRef.current < MIN_CLICK_GAP_MS) return;
    lastGapRef.current = at;
    takenRef.current.add(id);
    clicksRef.current.push({ round: roundRef.current, id, atMs: at });
  }

  async function start() {
    if (arming || phaseRef.current === "play" || phaseRef.current === "gap") return;
    setArming(true);
    setResult(null);
    setNameMessage("");
    let seed = localSeed();
    let token: string | null = null;
    try {
      const res = await fetch("/api/doud-click/session", { method: "POST" });
      if (res.ok) {
        const data = (await res.json()) as { seed?: number; token?: string };
        if (typeof data.seed === "number" && data.seed > 0 && typeof data.token === "string") {
          seed = data.seed;
          token = data.token;
        }
      }
    } catch {
      token = null;
    }
    playIdRef.current += 1;
    seedRef.current = seed;
    tokenRef.current = token;
    clicksRef.current = [];
    winsRef.current = { you: 0, doud: 0 };
    totalsRef.current = { you: 0, doud: 0 };
    closedRef.current = -1;
    finishRef.current = false;
    roundsRef.current = buildMatch(seed);
    setPlace({ x: 50, y: 46 });
    setArming(false);
    beginRound(0);
    setRunId((value) => value + 1);
  }

  async function onName(event: FormEvent) {
    event.preventDefault();
    const parsed = validateClickUsername(name);
    if (!parsed.ok) {
      setNameMessage(clickUsernameMessage(parsed.reason));
      return;
    }
    setBusy(true);
    setNameMessage("");
    try {
      const res = await fetch("/api/doud-click/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: parsed.username, gameToken: tokenRef.current }),
      });
      const data = (await res.json()) as {
        error?: string;
        username?: string;
        saved?: boolean;
        message?: string;
        best?: number | null;
        recent?: Recent[];
      };
      if (!res.ok || !data.username) {
        setNameMessage(data.error ?? "That name could not be saved.");
        return;
      }
      setUsername(data.username);
      setBest(typeof data.best === "number" ? data.best : null);
      setRecent(Array.isArray(data.recent) ? data.recent : []);
      setResult((prev) =>
        prev
          ? {
              ...prev,
              saved: Boolean(data.saved),
              needsUsername: !data.saved,
              message: data.message || (data.saved ? "Saved." : prev.message),
            }
          : prev,
      );
      if (data.saved) onSavedRef.current?.();
    } catch {
      setNameMessage("Scores are not ready yet.");
    } finally {
      setBusy(false);
    }
  }

  const showSave = phase === "done" && !!result && !username && !result.saved && result.message !== "Saving.";

  return (
    <div className="esi-race" data-motion={reduce ? "reduce" : "full"} data-phase={phase}>
      {phase === "idle" ? null : (
        <p className="esi-race__score" aria-live="polite">
          {phase === "done" && result ? TITLES[result.outcome] : `You ${you} : Doud ${doud}`}
        </p>
      )}
      {phase === "play" || phase === "gap" ? (
        <p className="esi-race__react" aria-hidden>
          {reaction}
        </p>
      ) : null}
      {phase === "play" || phase === "gap" ? (
        <div className="esi-race__pips" aria-hidden>
          {ROUNDS.map((_, index) => (
            <span key={index} data-state={index < round ? "done" : index === round ? "now" : "wait"} />
          ))}
        </div>
      ) : null}
      <div className="esi-race__stage" data-testid="doud-click-stage">
        <img
          className="esi-race__mascot"
          src={mascot}
          alt=""
          draggable={false}
          style={{ left: `${place.x}%`, top: `${place.y}%` }}
        />
        {spots.map((spot) => (
          <button
            key={spot.id}
            type="button"
            className={spot.golden ? "esi-race__moment esi-race__moment--gold" : "esi-race__moment"}
            style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
            aria-label={spot.golden ? "Golden moment" : "Moment"}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              take(spot.id);
            }}
            onClick={() => take(spot.id)}
          />
        ))}
      </div>
      {phase === "done" && result ? (
        <div className="esi-race__end" data-testid="doud-click-end">
          <p>
            Rounds {result.youRounds} to {result.doudRounds}
          </p>
          <p>
            You {result.youPoints} : Doud {result.doudPoints}
          </p>
          {result.message ? <p>{result.message}</p> : null}
          {username && best != null ? <p>Your best {best}</p> : null}
          {username && recent.length > 0 ? <p>Recent {recent.map((score) => score.points).join(", ")}</p> : null}
        </div>
      ) : null}
      {showSave ? (
        <form className="esi-tm-form esi-click-save" data-testid="doud-click-username" noValidate onSubmit={onName}>
          <p>Save your score</p>
          <label>
            <span className="sr-only">Username</span>
            <input
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={16}
              placeholder="Username"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <button type="submit" className="esi-race__again" disabled={busy}>
            Save
          </button>
          {nameMessage ? <p>{nameMessage}</p> : null}
        </form>
      ) : null}
      {phase === "idle" && username && best != null ? <p>Your best {best}</p> : null}
      {phase !== "play" && phase !== "gap" ? (
        <button type="button" className="esi-race__again" data-testid="doud-click-play" onClick={() => void start()} disabled={arming}>
          {phase === "idle" ? "Click to play" : "Play again"}
        </button>
      ) : null}
    </div>
  );
}
