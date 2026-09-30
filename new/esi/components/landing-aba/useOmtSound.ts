"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import {
  OMT_HEARD_NONE,
  OMT_LINES,
  omtHeard,
  omtCuesFired,
  omtEnqueue,
  omtLineAt,
  omtLineById,
  omtLinesCrossed,
  omtQueueShouldClear,
  omtVoiceSrc,
  type OmtFrame,
  type OmtLine,
} from "@/lib/landing/one-more-thing";
import { playOmtCue } from "@/lib/landing/one-more-thing-sound";

/** Effects drop to this level while someone is talking, so they never cover a line. */
const OMT_CUE_DUCK = 0.6;

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };
type ActivationNavigator = Navigator & { userActivation?: { hasBeenActive: boolean } };

/**
 * The conversation, voiced. Lines queue as scroll reaches them and each clip plays to the
 * end before the next starts. Browsers only allow audio after the visitor has clicked or
 * tapped the page once, so until then the pill reads "Tap for sound". The pill also mutes.
 */
export function useOmtSound(frame: OmtFrame, progress: number) {
  const [muted, setMuted] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [heard, hear] = useReducer(omtHeard, OMT_HEARD_NONE);
  const ctxRef = useRef<AudioContext | null>(null);
  const clipsRef = useRef(new Map<string, HTMLAudioElement>());
  const currentRef = useRef<HTMLAudioElement | null>(null);
  const queueRef = useRef<string[]>([]);
  const prevFrameRef = useRef(frame);
  const prevProgressRef = useRef(progress);
  const entered = progress > 0;

  useEffect(() => {
    const nav = navigator as ActivationNavigator;
    if (nav.userActivation && !nav.userActivation.hasBeenActive) setBlocked(true);
  }, []);

  const clipFor = useCallback((item: OmtLine) => {
    const clips = clipsRef.current;
    let clip = clips.get(item.id);
    if (!clip) {
      clip = new Audio(omtVoiceSrc(item));
      clip.preload = "auto";
      clips.set(item.id, clip);
    }
    return clip;
  }, []);

  useEffect(() => {
    if (entered) for (const item of OMT_LINES) clipFor(item);
  }, [entered, clipFor]);

  const stopAll = useCallback(() => {
    queueRef.current = [];
    const clip = currentRef.current;
    if (clip) {
      clip.onplaying = null;
      clip.onended = null;
      clip.onerror = null;
      clip.pause();
      currentRef.current = null;
    }
    hear({ type: "clear" });
  }, []);

  const playNext = useCallback(() => {
    const id = queueRef.current.shift();
    const item = id ? omtLineById(id) : null;
    if (!item) {
      currentRef.current = null;
      return;
    }
    const clip = clipFor(item);
    currentRef.current = clip;
    clip.currentTime = 0;
    clip.onplaying = () => hear({ type: "playing", line: item });
    clip.onended = () => {
      hear({ type: "ended" });
      playNext();
    };
    clip.onerror = () => playNext();
    clip
      .play()
      .then(() => setBlocked(false))
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "NotAllowedError") {
          setBlocked(true);
          stopAll();
          return;
        }
        playNext();
      });
  }, [clipFor, stopAll]);

  const unlockEffects = useCallback(() => {
    const Ctx = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
    if (Ctx && !ctxRef.current) ctxRef.current = new Ctx();
    void ctxRef.current?.resume();
  }, []);

  useEffect(() => {
    const unlock = () => {
      unlockEffects();
      setBlocked(false);
    };
    const opts = { once: true, capture: true } as const;
    window.addEventListener("pointerdown", unlock, opts);
    window.addEventListener("keydown", unlock, opts);
    return () => {
      window.removeEventListener("pointerdown", unlock, opts);
      window.removeEventListener("keydown", unlock, opts);
    };
  }, [unlockEffects]);

  const on = !muted && !blocked;

  const toggle = useCallback(() => {
    if (on) {
      stopAll();
      setMuted(true);
      return;
    }
    unlockEffects();
    setMuted(false);
    setBlocked(false);
    stopAll();
    const item = omtLineAt(progress);
    if (item) {
      queueRef.current = [item.id];
      playNext();
    }
  }, [on, progress, playNext, stopAll, unlockEffects]);

  useEffect(() => {
    const prev = prevProgressRef.current;
    prevProgressRef.current = progress;
    if (omtQueueShouldClear(prev, progress)) {
      stopAll();
      return;
    }
    if (muted) return;
    const crossed = omtLinesCrossed(prev, progress);
    if (!crossed.length) return;
    queueRef.current = omtEnqueue(queueRef.current, crossed);
    if (!currentRef.current) playNext();
  }, [muted, progress, playNext, stopAll]);

  useEffect(() => {
    const prev = prevFrameRef.current;
    prevFrameRef.current = frame;
    const ctx = ctxRef.current;
    if (!on || !ctx || ctx.state !== "running") return;
    const level = currentRef.current ? OMT_CUE_DUCK : 1;
    for (const cue of omtCuesFired(prev, frame)) playOmtCue(ctx, cue, level);
  }, [frame, on]);

  useEffect(
    () => () => {
      stopAll();
      void ctxRef.current?.close();
      ctxRef.current = null;
    },
    [stopAll],
  );

  return { on, muted, blocked, heard, speaking: heard.speaking, toggle };
}
